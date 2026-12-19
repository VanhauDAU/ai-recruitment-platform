import { Download, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  Alert, Avatar, Badge, Button, CountBadge, DescriptionList, EmptyState, IconButton, LinkButton, Progress, ResultState, Skeleton,
  SkeletonText, Spinner, StatusDot, Timeline,
} from '@/shared/ui/core'
import { mascotAvatar } from '@/shared/ui/core/mascot-avatar'
import GallerySection, { Row } from './GallerySection'

// Một seed cho mỗi biến thể để xem trọn bộ 16 avatar.
const MASCOT_SEEDS = Object.values(Object.fromEntries(
  Array.from({ length: 200 }, (_, i) => `seed-${i}`).reverse().map((seed) => [mascotAvatar(seed).poster, seed]),
)).sort((a, b) => mascotAvatar(a).poster.localeCompare(mascotAvatar(b).poster))

export default function BasicsSection() {
  return (
    <>
      <GallerySection id="buttons" title="Nút" description="Mỗi vùng chỉ một nút primary; danger cho hành động phá hủy.">
        <Row label="Biến thể">
          <Button variant="primary" icon={<Plus aria-hidden />}>Đăng tin mới</Button>
          <Button>Xuất báo cáo</Button>
          <Button variant="ghost">Bỏ qua</Button>
          <Button variant="link">Xem chi tiết</Button>
        </Row>
        <Row label="Nguy hiểm">
          <Button variant="primary" danger icon={<Trash2 aria-hidden />}>Xóa tin</Button>
          <Button danger>Đóng tin</Button>
          <Button variant="ghost" danger>Chặn ứng viên</Button>
        </Row>
        <Row label="Cỡ / trạng thái">
          <Button size="sm">Nhỏ</Button>
          <Button>Vừa</Button>
          <Button size="lg">Lớn</Button>
          <Button variant="primary" loading>Đang lưu</Button>
          <Button disabled>Đã tắt</Button>
        </Row>
        <Row label="Icon / liên kết">
          <IconButton label="Sửa"><Pencil aria-hidden /></IconButton>
          <IconButton label="Tải xuống" variant="secondary"><Download aria-hidden /></IconButton>
          <IconButton label="Xóa" danger><Trash2 aria-hidden /></IconButton>
          <LinkButton to="/__ui#data" variant="secondary">Liên kết dạng nút</LinkButton>
        </Row>
      </GallerySection>
      <GallerySection id="feedback" title="Trạng thái và thông báo">
        <Row label="Badge">
          <Badge>Bản nháp</Badge>
          <Badge tone="brand">Mới</Badge>
          <Badge tone="success">Đang hiển thị</Badge>
          <Badge tone="warning">Sắp hết hạn</Badge>
          <Badge tone="danger">Đã đóng</Badge>
          <Badge tone="info" variant="outline">Phỏng vấn</Badge>
          <Badge tone="brand" onRemove={() => {}}>Hà Nội</Badge>
        </Row>
        <Row label="StatusDot / đếm">
          <StatusDot tone="success">Đã xác nhận</StatusDot>
          <StatusDot tone="warning">Chờ phản hồi</StatusDot>
          <StatusDot tone="danger">Từ chối</StatusDot>
          <StatusDot>Chưa xem</StatusDot>
          <CountBadge count={6} />
          <CountBadge count={128} />
          <CountBadge count={4} muted />
        </Row>
        <div className="flex max-w-3xl flex-col gap-2">
          <Alert tone="info" title="Tin sẽ hiển thị sau khi quản trị viên duyệt, thường trong 2 giờ làm việc." />
          <Alert tone="success" title="Đã gửi lời mời phỏng vấn tới 3 ứng viên." onClose={() => {}} />
          <Alert tone="warning" title="Tin tuyển dụng hết hạn sau 2 ngày." action={<Button size="sm">Gia hạn</Button>} />
          <Alert tone="danger" title="Không tải được danh sách hồ sơ.">Kiểm tra kết nối mạng rồi thử lại.</Alert>
        </div>
        <Row label="Progress">
          <div className="w-64"><Progress value={64} showValue label="Hoàn thiện hồ sơ công ty" /></div>
          <div className="w-64"><Progress value={100} tone="success" showValue /></div>
        </Row>
        <Row label="Chờ tải">
          <Spinner />
          <Skeleton width={120} height={36} radius={8} />
          <div className="w-72"><SkeletonText lines={3} /></div>
        </Row>
        <Row label="Avatar">
          <Avatar name="Nguyễn Văn An" size="sm" />
          <Avatar name="Trần Thị Bích" />
          <Avatar name="Lê Hoàng" size="lg" />
          <Avatar name="Công ty ProCV" variant="logo" size="lg" src="/favicon-32.png" />
          <Avatar name="Phạm Minh" size="xl" />
          <Avatar name="Fanpage ProCV" size="lg" fallback="initials" />
        </Row>
        <Row label="Avatar mascot mặc định (rê chuột để chuyển động)">
          {MASCOT_SEEDS.map((seed) => <Avatar key={seed} seed={seed} size={64} />)}
        </Row>
        <Row label="Avatar mascot luôn chuyển động">
          {MASCOT_SEEDS.slice(0, 4).map((seed) => <Avatar key={seed} seed={seed} size={80} motion="loop" />)}
        </Row>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-line"><EmptyState compact title="Chưa có hồ sơ nào" description="Hồ sơ ứng tuyển vào tin này sẽ hiện ở đây." /></div>
          <div className="rounded-xl border border-line">
            <EmptyState scene="emptyStateJobs" title="Bạn chưa đăng tin nào" description="Đăng tin đầu tiên để bắt đầu nhận hồ sơ." action={<Button variant="primary" icon={<Plus aria-hidden />}>Đăng tin</Button>} />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-line"><ResultState status="404" titleAs="p" title="Không tìm thấy công ty" description="Trang công ty này không tồn tại hoặc không còn được hiển thị." action={<Button variant="primary">Xem danh sách công ty</Button>} /></div>
          <div className="rounded-xl border border-line"><ResultState status="error" titleAs="p" title="Chưa tải được trung tâm trợ giúp" description="Kết nối có thể đang gián đoạn." action={<Button variant="primary">Thử lại</Button>} /></div>
        </div>
      </GallerySection>
      <GallerySection id="display" title="Hiển thị thông tin">
        <div className="grid gap-6 lg:grid-cols-2">
          <DescriptionList
            columns={2}
            items={[
              { label: 'Mã tin', value: 'TD-1042' },
              { label: 'Cấp bậc', value: 'Nhân viên' },
              { label: 'Mức lương', value: '15 – 25 triệu' },
              { label: 'Hạn nộp', value: '31/12/2026' },
              { label: 'Địa điểm', value: 'Tầng 5, 12 Duy Tân, Cầu Giấy, Hà Nội', full: true },
            ]}
          />
          <Timeline
            items={[
              { key: 1, title: 'Mời phỏng vấn vòng 2', time: '02/12/2026 · 10:20', tone: 'brand', description: 'Lịch: 05/12 lúc 14:00, Google Meet.' },
              { key: 2, title: 'Đạt vòng sàng lọc', time: '28/11/2026 · 09:05', tone: 'success' },
              { key: 3, title: 'Nộp hồ sơ', time: '25/11/2026 · 21:40' },
            ]}
          />
        </div>
      </GallerySection>
    </>
  )
}
