# Chuyển production procv.site sang VPS Oracle Cloud (13/12/2026)

Nhật ký và các bước thực hiện khi chuyển procv.site từ VPS Azure (`procv-vm`,
85.211.241.231) sang VPS Oracle Cloud. Runbook chung vẫn là
[huong-dan-deployment.md](huong-dan-deployment.md). Tài liệu này chỉ ghi phần
riêng của Oracle (ARM64, tường lửa của image Oracle, Security List) và trình tự
chuyển dữ liệu.

## Thông số VPS mới

| Mục | Giá trị |
| --- | --- |
| Nhà cung cấp | Oracle Cloud Infrastructure, vùng `ap-batam-1` (Indonesia North, Batam), AD-1 |
| Instance | `instance-20261213-1445`, shape `VM.Standard.A1.Flex` (Ampere, **ARM64/aarch64**) |
| Cấu hình | 2 OCPU, 12 GB RAM, ổ boot 100 GB (~96 GB dùng được), băng thông 2 Gbps |
| OS | Canonical Ubuntu 24.04 (`Canonical-Ubuntu-24.04-aarch64-2026.11.05-0`) |
| IP công khai | `168.110.197.76` |
| VCN | `vcn-20261213-1447`, Security List mặc định |
| SSH | `ssh -i ~/.ssh/procv_oracle deploy@168.110.197.76` (user `ubuntu` gốc bị `AllowUsers deploy` chặn sau bootstrap) |

Khóa SSH là file `ssh-key-2026-12-13.key` do Oracle sinh lúc tạo instance (cả 3
bản trong `~/Downloads` giống hệt nhau), đã chép thành `~/.ssh/procv_oracle`
(chmod 600).

## Hiện trạng trước khi chuyển

- Trên Azure, procv đã tắt: VM đang chạy dự án khác (`qllh`), các container
  procv đều dừng, crontab sao lưu procv đã bị comment (`# tat-procv`).
  procv.site trả **525** (Cloudflare không bắt tay được TLS với origin).
- DB procv vẫn nằm trong volume `procv_pgdata` trên Azure (777 MB). Postgres đã
  được tắt sạch (không có `postmaster.pid`). Có thêm các bản `.dump.age` trong
  `/srv/procv/backups` (mới nhất 10/12 00:15) và trên R2.
- Media và file riêng nằm trên R2, không phụ thuộc VPS.

## Các bước đã làm

### 1. Đăng nhập lần đầu bằng `ubuntu`

```bash
ssh -i ~/.ssh/procv_oracle ubuntu@168.110.197.76
```

Kiểm tra: `uname -m` = `aarch64`, 2 CPU, 11 GiB RAM, không swap, 96 GB trống.

### 2. Gỡ tường lửa mặc định của image Oracle

Image Ubuntu của Oracle cài sẵn `iptables-persistent`. Gói này nạp
`/etc/iptables/rules.v4` lúc khởi động, gồm `REJECT` cuối chain `INPUT` (chỉ chừa
cổng 22) và `REJECT` trong `FORWARD`. Nó xung đột với ufw và với rule Docker mà
`bootstrap_vps.sh` dựng, nên gỡ **trước** khi chạy bootstrap:

```bash
sudo DEBIAN_FRONTEND=noninteractive apt-get purge -y iptables-persistent netfilter-persistent
sudo iptables -F INPUT && sudo iptables -P INPUT ACCEPT
sudo iptables -D FORWARD -j REJECT --reject-with icmp-host-prohibited
sudo rm -f /etc/iptables/rules.v4 /etc/iptables/rules.v6
```

### 3. Chạy bootstrap

`bootstrap_vps.sh` chép key của **root** sang user `deploy`. Trên Oracle, key nằm
ở user `ubuntu`, nên chép sang root trước:

```bash
# trên máy dev
scp -i ~/.ssh/procv_oracle scripts/deploy/bootstrap_vps.sh ubuntu@168.110.197.76:
# trên VPS (user ubuntu)
sudo install -d -m 700 /root/.ssh && sudo install -m 600 ~/.ssh/authorized_keys /root/.ssh/authorized_keys
sudo bash bootstrap_vps.sh > bootstrap.log 2>&1
```

Kết quả: Docker 29.10.2 (arm64), user `deploy`, SSH chỉ cho `deploy` bằng key,
ufw chỉ mở 22, chain `DOCKER-USER` chỉ cho dải IP Cloudflare vào 80/443,
fail2ban, swap 4 GB, múi giờ Asia/Ho_Chi_Minh. Từ đây đăng nhập bằng
`deploy@168.110.197.76`.

### 4. Mở cổng 80/443 ở Security List của Oracle

Ngoài tường lửa trong máy, Oracle còn chặn ở tầng mạng ảo. Security List mặc định
chỉ mở 22. Vào Console → Networking → Virtual cloud networks →
`vcn-20261213-1447` → Security → *Default Security List* → Security rules →
**Add Ingress Rules**, thêm hai rule (ô cổng nhập `80,443` chỉ lưu được 80, nên
tạo hai rule riêng):

| Stateless | Source CIDR | Protocol | Destination port |
| --- | --- | --- | --- |
| No | `0.0.0.0/0` | TCP | `80` |
| No | `0.0.0.0/0` | TCP | `443` |

Mở cho `0.0.0.0/0` là đủ, vì trong máy `DOCKER-USER` đã chỉ cho IP Cloudflare.

### 5. Clone repo, chép secret từ Azure

Repo public nên clone qua HTTPS:

```bash
git clone https://github.com/VanhauDAU/ai-recruitment-platform.git /srv/procv
```

Chép thẳng từ Azure sang Oracle qua máy dev (dữ liệu chỉ đi qua pipe, không lưu
lại trên máy dev):

```bash
ssh -i ~/.ssh/procv_azure deploy@85.211.241.231 \
  'tar -C /srv/procv -cf - backend/.env frontend/.env deploy/certs/origin.key deploy/certs/origin.pem deploy/certs/cloudflare-origin-pull-ca.pem' \
| ssh -i ~/.ssh/procv_oracle deploy@168.110.197.76 \
  'tar -C /srv/procv -xpf - && chmod 600 /srv/procv/backend/.env /srv/procv/frontend/.env /srv/procv/deploy/certs/origin.key'

ssh -i ~/.ssh/procv_azure deploy@85.211.241.231 'tar -C ~ -cf - .config/rclone' \
| ssh -i ~/.ssh/procv_oracle deploy@168.110.197.76 'tar -C ~ -xpf - && chmod 600 ~/.config/rclone/*'
```

- `backend/.env`, `frontend/.env`: giữ nguyên mọi secret (DB, Redis, R2,
  Resend, OAuth, reCAPTCHA, `BACKUP_AGE_RECIPIENT`…). Không đổi IP nào trong env.
- Chứng chỉ Cloudflare Origin cấp theo tên miền, không theo IP, nên dùng lại được.
- `rclone.conf`: ba remote `r2-backup`, `r2-backup-files`, `r2-backup-public`
  cho sao lưu.

Bật hồ sơ tài nguyên gọn (12 GB RAM, chỉ 2 OCPU):

```bash
ln -sfn compose.8gb.yml /srv/procv/deploy/compose.local.yml
```

### 6. Chép mô hình đối sánh

Bản mô hình trên máy dev thiếu file trọng số, nên chép từ Azure (~1,6 GB):

```bash
ssh -i ~/.ssh/procv_azure deploy@85.211.241.231 \
  'tar -C /srv/procv -cf - ml/models/multilingual-e5-base/wise-v1 ml/models/mmarco-mMiniLMv2-L12/req-ce-v1' \
| ssh -i ~/.ssh/procv_oracle deploy@168.110.197.76 \
  'tar -C /srv/procv -xpf - && chmod -R a+rX /srv/procv/ml/models'
```

`chmod a+rX` là bắt buộc: ml-worker chạy uid 1000 phải đọc được `model.safetensors`.

### 7. Build image trên ARM64

```bash
cd /srv/procv && scripts/deploy/compose.sh build
```

Cả ba image (`procv-backend`, `procv-ml-worker`, `procv-web`) build được trên
aarch64 mà không phải sửa gì: torch CPU, Playwright Chromium, pgvector và redis
đều có bản arm64.

### 8. Deploy lần đầu (DB trống)

```bash
nohup bash scripts/deploy/deploy.sh > logs/deploy-first.log 2>&1 &
```

Deploy commit `e706a04070a9` (main). Kết quả: 11 container healthy,
`/api/health/ready/` 200.

### 9. Chuyển DB từ Azure

Trên Azure, chỉ bật container `db` của procv (không bật backend, nên không ai ghi
thêm dữ liệu), rồi dump trong container:

```bash
cd /srv/procv && scripts/deploy/compose.sh up -d db
docker exec procv-db-1 pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc -f /tmp/procv-azure-final.dump
docker cp procv-db-1:/tmp/procv-azure-final.dump /srv/procv/backups/
sha256sum /srv/procv/backups/procv-azure-final.dump
```

Chép sang Oracle (750 MB, ~14 phút) rồi so checksum. Cả hai bên đều là
`fa2231b4…396f4b`:

```bash
ssh -i ~/.ssh/procv_azure deploy@85.211.241.231 'cat /srv/procv/backups/procv-azure-final.dump' \
| ssh -i ~/.ssh/procv_oracle deploy@168.110.197.76 'cat > /srv/procv/backups/procv-azure-final.dump && sha256sum /srv/procv/backups/procv-azure-final.dump'
```

Tắt lại db trên Azure (`docker stop procv-db-1`). Volume `procv_pgdata` vẫn để
nguyên làm bản dự phòng.

Khôi phục trên Oracle. DB đích đang trống nên bỏ bản sao an toàn:

```bash
nohup bash scripts/deploy/restore_db.sh --yes --skip-safety-dump backups/procv-azure-final.dump > logs/restore-azure.log 2>&1 &
```

Sau khi khôi phục có 1.389 tài khoản, 1.205 tin, 73 công ty, 7.249 hồ sơ ứng
tuyển. Embedding nằm sẵn trong dump và cùng mô hình nên không cần `matching_backfill`.

Lưu ý khi chờ qua SSH: `pgrep -f "scripts/deploy/restore_db.sh"` khớp luôn với
chính lệnh ssh đang chạy, nên vòng chờ không bao giờ dừng. Dùng mẫu neo
`^bash scripts/deploy/...` hoặc đọc dòng cuối log.

### 10. Đổi DNS trên Cloudflare

Nameserver của procv.site là Cloudflare (`kellen`, `luciana`.ns.cloudflare.com),
nên **không cần vào Tenten** (nhà đăng ký). Dashboard Cloudflare → procv.site →
DNS → Records, sửa 4 bản ghi A từ `85.211.241.231` sang `168.110.197.76`, giữ
**Proxied** (mây cam):

| Tên | Loại | Giá trị mới | Proxy |
| --- | --- | --- | --- |
| `procv.site` | A | 168.110.197.76 | Proxied |
| `www` | A | 168.110.197.76 | Proxied |
| `tuyendung` | A | 168.110.197.76 | Proxied |
| `quantri` | A | 168.110.197.76 | Proxied |

Không đổi các bản ghi khác (`media` → R2, CNAME/TXT/MX của email Resend/Brevo/
Cloudflare Email Routing).

Kết quả kiểm tra ngay sau khi đổi: `https://procv.site/` 200,
`/api/health/ready/` 200, `www` 301 về `procv.site`, `tuyendung` 200, `quantri` 200.

### 11. Lịch sao lưu

```bash
crontab -e
```

```cron
0 3 * * * /srv/procv/scripts/deploy/backup_db.sh >/dev/null 2>>/srv/procv/backups/cron-errors.log
30 3 * * * /srv/procv/scripts/deploy/backup_files.sh >/dev/null 2>>/srv/procv/backups/cron-errors.log
```

VPS Oracle không có auto-shutdown như Azure, nên dùng lại giờ 03:00/03:30.
Tránh deploy trong khung 03:00–03:35.

## Việc sau khi chuyển

- **Geoapify** (đã làm 13/12): key tìm địa chỉ phía máy chủ (key tạo trước
  trong project `procv`) giới hạn theo IP. Ở myprojects.geoapify.com → API keys,
  "Allowed IP addresses" đã đổi từ `85.211.241.231` sang `168.110.197.76`.
  `/api/public/locations/geo/autocomplete/?q=...` trả gợi ý `place` từ Geoapify.
  Chưa đổi thì tìm địa chỉ chỉ chạy theo phường/xã.
- Các dịch vụ ngoài khác (OAuth Google/Facebook, reCAPTCHA, Resend, Telegram
  webhook, mạng xã hội, VietMap tile) cấu hình theo **tên miền**, nên không phải đổi.
- VPS Azure: procv đã dừng, volume `procv_pgdata` và các bản dump vẫn còn.
  Xóa khi đã chắc VPS Oracle chạy ổn.

## Cập nhật production từ nay

```bash
ssh -i ~/.ssh/procv_oracle deploy@168.110.197.76
cd /srv/procv && nohup bash scripts/deploy/deploy.sh > logs/deploy-$(date +%Y%m%d-%H%M).log 2>&1 &
```

Build trên 2 OCPU ARM mất lâu hơn Azure. Nếu RAM dư nhiều (xem `docker stats`),
có thể bỏ hồ sơ 8 GB bằng `rm deploy/compose.local.yml && scripts/deploy/compose.sh up -d`.
Chỉ làm vậy khi tổng `mem_limit` của hồ sơ 16 GB vẫn vừa 12 GB RAM + 4 GB swap.
