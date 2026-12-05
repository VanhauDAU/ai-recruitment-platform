"""Bài trợ giúp cho nhà tuyển dụng, đối chiếu với đặc tả miền NTD, chiến dịch và ProCV Connect."""

FAQ, GUIDE = 'FAQ', 'GUIDE'

ARTICLES = [
    {
        'category': 'ntd-dang-ky-va-xac-thuc',
        'slug': 'dang-ky-tai-khoan-nha-tuyen-dung',
        'type': GUIDE,
        'order': 10,
        'title': 'Đăng ký tài khoản nhà tuyển dụng',
        'seo_description': 'Các bước tạo tài khoản nhà tuyển dụng trên ProCV: thông tin bắt buộc và xác thực email.',
        'source_reference': 'docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 2; POST /api/employer/register/',
        'body': """<p>Tài khoản nhà tuyển dụng tách biệt với tài khoản ứng viên, kể cả khi dùng cùng email. Bạn đăng ký tại trang dành cho nhà tuyển dụng bằng email hoặc Google.</p>
<h2>Thông tin cần chuẩn bị</h2>
<ul>
  <li>Email công việc và mật khẩu 8–25 ký tự, có chữ hoa, chữ thường và chữ số.</li>
  <li>Họ tên, giới tính, số điện thoại liên hệ và tỉnh/thành nơi làm việc.</li>
  <li>Đồng ý điều khoản sử dụng và chính sách quyền riêng tư (bắt buộc); nhận tin tiếp thị là tùy chọn.</li>
</ul>
<h2>Sau khi đăng ký</h2>
<ol>
  <li><strong>Xác thực email</strong> bằng liên kết ProCV gửi tới hộp thư.</li>
  <li>Chuyển tới <strong>checklist xác thực nhà tuyển dụng</strong> để mở khóa đăng tin và xem hồ sơ ứng viên.</li>
</ol>
<p>Đăng ký bằng Google sẽ yêu cầu hoàn thiện hồ sơ người liên hệ trước. Đăng ký không tự tạo công ty; bạn chọn hoặc tạo công ty trong checklist.</p>""",
    },
    {
        'category': 'ntd-dang-ky-va-xac-thuc',
        'slug': 'checklist-xac-thuc-nha-tuyen-dung',
        'type': GUIDE,
        'order': 11,
        'title': 'Hoàn thành checklist xác thực nhà tuyển dụng',
        'seo_description': 'Sáu bước xác thực nhà tuyển dụng trên ProCV, giấy tờ cần nộp, cấp tài khoản 0–3 và hạn mức đăng tin tương ứng.',
        'source_reference': 'docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 5 và 11; site settings employer_free_job_quota, employer_verified_level_three_job_quota',
        'body': """<p>Trang <strong>Xác thực nhà tuyển dụng</strong> là checklist làm dần, không cần xong trong một lần:</p>
<ol>
  <li>Xác thực số điện thoại bằng mã SMS.</li>
  <li>Chọn công ty có sẵn hoặc tạo công ty mới.</li>
  <li>Nộp giấy tờ: <em>giấy đăng ký doanh nghiệp</em>, hoặc <em>giấy ủy quyền kèm CCCD/hộ chiếu</em> nếu bạn không phải người đại diện. Tệp JPG, PNG hoặc PDF tối đa 5 MB.</li>
  <li>Tải văn bản thỏa thuận xử lý dữ liệu cá nhân giữa ứng viên và nhà tuyển dụng.</li>
  <li>Đồng ý thỏa thuận xử lý dữ liệu (DPA) với nền tảng.</li>
  <li>Đăng tin đầu tiên (được ghi nhận khi tin thực sự công khai).</li>
</ol>
<h2>Thẩm định hồ sơ</h2>
<ul>
  <li>Mọi tệp được quét an toàn trước khi lưu. Quản trị viên duyệt từng giấy tờ, sau đó ra quyết định cho cả hồ sơ.</li>
  <li>Hồ sơ có thể được duyệt, yêu cầu bổ sung hoặc từ chối. Sau 3 lần bị từ chối cuối cùng, bạn cần quản trị viên mở khóa mới nộp lại được.</li>
</ul>
<h2>Cấp tài khoản và hạn mức đăng tin</h2>
<table>
  <thead><tr><th>Cấp</th><th>Điều kiện</th></tr></thead>
  <tbody>
    <tr><td>0</td><td>Chưa xác thực email</td></tr>
    <tr><td>1</td><td>Đã xác thực email</td></tr>
    <tr><td>2</td><td>Thêm số điện thoại đã xác minh và giấy tờ đã được duyệt</td></tr>
    <tr><td>3</td><td>Hồ sơ xác thực được duyệt cho đúng công ty</td></tr>
  </tbody>
</table>
<p>Hạn mức tính trên số tin từng được đăng công khai: mặc định 3 tin, nâng lên 100 tin khi đạt Cấp 3 và DPA còn hiệu lực.</p>""",
    },
    {
        'category': 'ntd-dang-ky-va-xac-thuc',
        'slug': 'xac-minh-so-dien-thoai-bang-sms',
        'type': FAQ,
        'order': 12,
        'title': 'Xác minh số điện thoại nhà tuyển dụng bằng SMS thế nào?',
        'seo_description': 'Quy tắc xác minh số điện thoại bằng mã OTP qua SMS cho nhà tuyển dụng ProCV: số hợp lệ, thời gian chờ, hạn mã và số lần nhập.',
        'source_reference': 'docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 7',
        'body': """<ul>
  <li>Chỉ nhận số di động Việt Nam. Bạn nhập lại mật khẩu trước khi ProCV gửi mã.</li>
  <li>Mã có hiệu lực 10 phút; mỗi lần gửi lại phải cách nhau 60 giây, và mã mới làm mã cũ mất hiệu lực.</li>
  <li>Nhập sai quá 5 lần thì cần yêu cầu mã mới.</li>
  <li>Tài khoản tạo bằng Google cần đặt mật khẩu đăng nhập trước khi xác minh số điện thoại.</li>
  <li>Khi đổi số, số cũ vẫn giữ hiệu lực cho tới khi số mới xác minh thành công.</li>
</ul>
<h2>Khi chưa gửi được SMS</h2>
<p>Nếu màn hình báo "Xác thực SMS hiện chưa sẵn sàng", hãy liên hệ bộ phận hỗ trợ của ProCV kèm email tài khoản và số di động cần xác minh. Quản trị viên sẽ gọi đến đúng số đó để xác nhận bạn là chủ tài khoản, rồi ghi nhận số đã xác minh; thao tác này được lưu vào nhật ký quản trị.</p>
<p>Không chia sẻ mã OTP cho bất kỳ ai, kể cả người tự nhận là nhân viên ProCV. Khi xác minh qua cuộc gọi, quản trị viên không bao giờ hỏi mật khẩu hay mã OTP của bạn.</p>""",
    },
    {
        'category': 'ntd-dang-ky-va-xac-thuc',
        'slug': 'chon-hoac-tao-cong-ty',
        'type': FAQ,
        'order': 13,
        'title': 'Chọn công ty có sẵn hay tạo công ty mới?',
        'seo_description': 'Cách liên kết tài khoản nhà tuyển dụng với công ty trên ProCV: yêu cầu tham gia, tạo công ty mới, quyền quản lý và thành viên.',
        'source_reference': 'backend/apps/employers/models/membership.py (CompanyJoinRequest); docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 3',
        'body': """<p>Tìm công ty theo tên, tên thương mại hoặc mã số thuế trước khi tạo mới để tránh trùng.</p>
<ul>
  <li><strong>Tham gia công ty có sẵn</strong>: bạn gửi yêu cầu tham gia, yêu cầu có hiệu lực khi quản lý công ty duyệt. Nếu công ty chưa có quản lý đủ điều kiện, quản trị viên ProCV duyệt thay.</li>
  <li><strong>Tạo công ty mới</strong>: bạn trở thành quản lý công ty ngay.</li>
  <li>Đã liên kết thì không tự đổi sang công ty khác được. Chọn nhầm, hãy liên hệ hỗ trợ.</li>
</ul>
<h2>Quản lý và thành viên</h2>
<ul>
  <li>Chỉ quản lý công ty tải logo, ảnh bìa và thư viện ảnh.</li>
  <li>Sau khi công ty đã có hồ sơ xác thực, mọi thay đổi thông tin công ty đi qua yêu cầu cập nhật để quản trị viên thẩm định.</li>
  <li>Tin, chiến dịch và hồ sơ ứng tuyển thuộc về người tạo; thành viên cùng công ty không xem dữ liệu tuyển dụng của nhau.</li>
</ul>""",
    },
    {
        'category': 'ntd-dang-ky-va-xac-thuc',
        'slug': 'dau-xac-thuc-tren-tin-tuyen-dung',
        'type': FAQ,
        'order': 14,
        'title': 'Làm sao để tin tuyển dụng có dấu xác thực?',
        'seo_description': 'Dấu xác thực trên tin tuyển dụng ProCV cần đủ năm điều kiện, trong đó có tên miền email công ty xác minh qua bản ghi DNS.',
        'source_reference': 'docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 5.4; site setting employer_badge_min_account_months',
        'body': """<p>Dấu xác thực giúp ứng viên tin tưởng tin của bạn. Dấu chỉ bật khi đủ cả năm điều kiện:</p>
<ol>
  <li>Email công việc của bạn thuộc tên miền công ty đã được xác minh.</li>
  <li>Số điện thoại đã xác minh.</li>
  <li>Hồ sơ xác thực đã được duyệt cùng bộ giấy tờ hiện hành.</li>
  <li>Tài khoản đủ thời gian hoạt động tối thiểu (mặc định 6 tháng).</li>
  <li>Không có báo cáo vi phạm nào bị xác nhận.</li>
</ol>
<h2>Xác minh tên miền</h2>
<p>Thêm bản ghi TXT <code>_procv-verification.&lt;tên-miền&gt;</code> theo giá trị ProCV cung cấp vào DNS của tên miền công ty. Hệ thống kiểm tra lại định kỳ 30 ngày một lần; gỡ bản ghi thì dấu sẽ mất sau thời gian ân hạn.</p>
<p>Cấp tài khoản, dấu xác thực và hạn mức đăng tin là ba chính sách riêng: đạt cấp 3 chưa chắc đã có dấu.</p>""",
    },
    {
        'category': 'ntd-dang-tin-tuyen-dung',
        'slug': 'dang-tin-va-dieu-kien-cong-khai',
        'type': GUIDE,
        'order': 10,
        'title': 'Đăng tin tuyển dụng và điều kiện để tin công khai',
        'seo_description': 'Tin trên ProCV công khai ngay khi đăng nếu tài khoản đủ điều kiện. Xem trường bắt buộc, cam kết chịu trách nhiệm và lý do bị chặn.',
        'source_reference': 'docs/01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md mục 3–4; docs/adr/adr-0014-job-post-moderation.md',
        'body': """<p>ProCV áp dụng <strong>hậu kiểm</strong>: tin hiển thị với ứng viên ngay khi bạn đăng, quản trị viên xử lý sau nếu có báo cáo hoặc phát hiện vi phạm.</p>
<h2>Lưu nháp và đăng</h2>
<ul>
  <li><strong>Lưu nháp</strong> không cần đủ thông tin và không tính vào hạn mức.</li>
  <li><strong>Đăng tin</strong> cần đủ: tiêu đề, mô tả, yêu cầu, quyền lợi, cấp bậc, loại công việc, hình thức làm việc, học vấn, kinh nghiệm, mức lương, số lượng, địa điểm, vị trí chuyên môn chính, hạn nhận hồ sơ và người nhận hồ sơ (họ tên, điện thoại, email).</li>
  <li>Mỗi lần đưa tin lên công khai, bạn xác nhận <strong>cam kết chịu trách nhiệm</strong> về nội dung tin.</li>
</ul>
<h2>Vì sao tin vẫn ở trạng thái nháp?</h2>
<ul>
  <li>Hồ sơ xác thực chưa được duyệt cho đúng công ty của tin.</li>
  <li>Thỏa thuận DPA chưa còn hiệu lực.</li>
  <li>Tài khoản đang bị tạm giữ do tuân thủ.</li>
  <li>Tin thuộc một chiến dịch chưa chạy.</li>
  <li>Đã dùng hết hạn mức đăng tin.</li>
</ul>
<p>Sửa tin đang tuyển có hiệu lực ngay và không làm thay đổi thứ tự hiển thị. Tin chưa từng đăng mới được xóa; tin đã đăng thì đóng hoặc sao chép thành nháp mới.</p>""",
    },
    {
        'category': 'ntd-dang-tin-tuyen-dung',
        'slug': 'tao-ban-nhap-tin-bang-ai',
        'type': GUIDE,
        'order': 11,
        'title': 'Tạo bản nháp tin tuyển dụng bằng AI',
        'seo_description': 'Dùng AI để viết bản nháp tin tuyển dụng từ brief hoặc chuẩn hóa JD có sẵn. Nội dung AI chỉ là gợi ý, không tự lưu hay tự đăng.',
        'source_reference': 'backend/apps/jobs/models/ai_generation.py; docs/07-algorithms/ai-tao-tin-tuyen-dung.md',
        'body': """<p>Trong form đăng tin, bảng <strong>Tạo tin tuyển dụng bằng AI</strong> có hai cách:</p>
<ul>
  <li><strong>Từ brief có hướng dẫn</strong>: nhập vị trí, trách nhiệm, yêu cầu, kỹ năng ưu tiên và quyền lợi (mỗi ý một dòng, tối đa 10 ý, mỗi ý 120 ký tự) cùng ghi chú văn phong.</li>
  <li><strong>Từ JD có sẵn</strong>: dán nội dung mô tả công việc để AI chuẩn hóa vào các trường của form. Thông tin liên hệ được loại bỏ trước khi gửi tới nhà cung cấp AI.</li>
</ul>
<h2>Những gì AI không điền</h2>
<p>Lương, địa điểm, lịch làm việc, hạn nộp, số lượng tuyển, chiến dịch, người nhận hồ sơ, tự động từ chối, yêu cầu giới tính và độ tuổi luôn do bạn tự nhập.</p>
<h2>Kiểm tra trước khi đăng</h2>
<ul>
  <li>Nội dung AI <strong>không bao giờ tự lưu hoặc tự đăng</strong>. Hãy đọc lại từng trường.</li>
  <li>Hệ thống tự loại quyền lợi không có căn cứ trong JD hoặc hồ sơ công ty đã duyệt, và các giá trị danh mục không hợp lệ.</li>
  <li>Không nhập dữ liệu ứng viên hay thông tin cá nhân nhạy cảm vào brief.</li>
</ul>
<p>Nếu AI lỗi hoặc quá tải, brief vẫn được giữ để bạn thử lại hoặc chuyển sang nhập thủ công.</p>""",
    },
    {
        'category': 'ntd-dang-tin-tuyen-dung',
        'slug': 'han-nop-thoi-gian-hien-thi-va-gia-han',
        'type': FAQ,
        'order': 12,
        'title': 'Hạn nhận hồ sơ, thời gian hiển thị và gia hạn tin hoạt động ra sao?',
        'seo_description': 'Phân biệt hạn nhận hồ sơ và chu kỳ hiển thị của tin trên ProCV, quy tắc gia hạn, đóng, mở lại và vì sao không có nút làm mới tin.',
        'source_reference': 'docs/01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md mục 6; docs/adr/adr-0030-fair-job-listing.md',
        'body': """<ul>
  <li><strong>Hạn nhận hồ sơ</strong>: tính theo giờ Việt Nam, tối đa 90 ngày kể từ hôm nay (gợi ý 30 ngày).</li>
  <li><strong>Chu kỳ hiển thị</strong>: bắt đầu từ lần đăng đầu, mặc định 30 ngày, tối đa 90 ngày. Tin chỉ công khai khi còn trong chu kỳ và còn hạn nộp.</li>
  <li><strong>Gia hạn</strong>: không rút ngắn hạn; tin đã hết hạn chỉ gia hạn được trong 30 ngày sau hạn cũ; tổng thời gian công khai không quá 90 ngày kể từ lần đăng đầu.</li>
  <li><strong>Đóng và mở lại</strong>: tin đóng có thể mở lại với hạn mới, cần xác nhận cam kết như khi đăng.</li>
</ul>
<h2>Thứ tự hiển thị</h2>
<p>Tin xếp theo thời điểm đăng công khai lần đầu. Sửa, gia hạn hay mở lại không đẩy tin lên đầu, và ProCV không có gói HOT/VIP. Muốn đăng lại như tin mới, hãy sao chép tin thành nháp rồi đăng (tính một lượt trong hạn mức).</p>""",
    },
    {
        'category': 'ntd-dang-tin-tuyen-dung',
        'slug': 'tin-bi-tam-an-va-cach-xu-ly',
        'type': FAQ,
        'order': 13,
        'title': 'Tin của tôi bị tạm ẩn, phải làm gì?',
        'seo_description': 'Các lý do khiến tin tuyển dụng trên ProCV bị ẩn: hậu kiểm vi phạm, chiến dịch tạm dừng, tài khoản bị giữ do xác thực hoặc DPA.',
        'source_reference': 'docs/01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md mục 5 và 8; docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 5.3',
        'body': """<p>Trang chi tiết tin cho biết loại tạm ẩn, thời điểm và nhóm lý do. Các trường hợp thường gặp:</p>
<ul>
  <li><strong>Hậu kiểm của quản trị viên</strong>: tin bị ẩn để xem xét hoặc do vi phạm đã xác nhận. Tin bị giữ không sửa, gia hạn, mở lại hay sao chép được cho tới khi quản trị viên khôi phục.</li>
  <li><strong>Chiến dịch tạm dừng</strong>: mọi tin của chiến dịch tạm biến mất với ứng viên; mở lại chiến dịch thì tin còn hạn tự hiển thị lại.</li>
  <li><strong>Hồ sơ xác thực bị thu hồi hoặc hết hạn</strong>: tin công khai bị ẩn, dữ liệu ứng viên bị khóa; duyệt lại hồ sơ thì tin tự hiện lại.</li>
  <li><strong>DPA quá hạn</strong>: đồng ý phiên bản DPA hiện hành để gỡ trạng thái giữ.</li>
  <li><strong>Hết hạn</strong>: tin quá hạn nộp hoặc hết chu kỳ hiển thị; hãy gia hạn nếu còn trong giới hạn.</li>
</ul>
<p>Cần trao đổi thêm về quyết định hậu kiểm, hãy liên hệ hỗ trợ và ghi mã tin.</p>""",
    },
    {
        'category': 'ntd-chien-dich-va-mang-xa-hoi',
        'slug': 'tao-va-kich-hoat-chien-dich',
        'type': GUIDE,
        'order': 10,
        'title': 'Tạo và kích hoạt chiến dịch tuyển dụng',
        'seo_description': 'Chiến dịch là một đợt tuyển gồm nhiều tin. Thiết lập thời gian, ngân sách, chọn tin, rồi kích hoạt ngay hoặc lên lịch trên ProCV.',
        'source_reference': 'docs/01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md mục 2; docs/adr/adr-0020-campaign-lifecycle-and-distribution.md',
        'body': """<p>Chiến dịch là một <strong>đợt tuyển</strong> gồm khoảng thời gian, ngân sách và nhiều tin, mỗi tin một vị trí với số lượng riêng. Chỉ tiêu của chiến dịch là tổng số người cần tuyển của các tin.</p>
<h2>Các bước thiết lập</h2>
<ol>
  <li><strong>Thông tin</strong>: ngày bắt đầu, ngày kết thúc hoặc tuyển liên tục, ngân sách và ghi chú.</li>
  <li><strong>Tin tuyển dụng</strong>: chọn tin nháp để đăng khi kích hoạt, hoặc tin đang hiển thị để gắn vào chiến dịch. Có thể tạo tin mới ngay từ bước này.</li>
  <li><strong>Kênh phân phối</strong> (không bắt buộc): thêm nơi bạn sẽ đăng tuyển.</li>
  <li><strong>Xem lại &amp; kích hoạt</strong>: checklist cho biết còn bao nhiêu việc trước khi kích hoạt và dẫn về đúng bước cần sửa.</li>
</ol>
<h2>Kích hoạt</h2>
<ul>
  <li><strong>Kích hoạt ngay</strong>: đăng mọi tin nháp đã chọn và gắn các tin còn lại. Một tin lỗi thì không có gì thay đổi.</li>
  <li><strong>Lên lịch</strong>: chiến dịch tự chạy vào ngày bắt đầu.</li>
</ul>
<p>Tạm dừng chiến dịch sẽ ẩn các tin của nó; hoàn tất hoặc hủy sẽ đóng hẳn các tin. Hệ thống tự hoàn tất chiến dịch sau ngày kết thúc và nhắc bạn trước 3 ngày.</p>""",
    },
    {
        'category': 'ntd-chien-dich-va-mang-xa-hoi',
        'slug': 'kenh-phan-phoi-link-theo-doi-va-nguon-ho-so',
        'type': GUIDE,
        'order': 11,
        'title': 'Kênh phân phối, link theo dõi và nguồn hồ sơ',
        'seo_description': 'Mỗi kênh chiến dịch có link theo dõi và mã QR riêng để biết hồ sơ đến từ đâu, chi phí trên mỗi hồ sơ và kênh nào hiệu quả nhất.',
        'source_reference': 'docs/01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md mục 2 (Phân phối đa kênh)',
        'body': """<p>Mỗi <strong>kênh</strong> là một nơi bạn đăng tuyển: Fanpage, nhóm Facebook, LinkedIn, Zalo, email, website công ty, tờ rơi có mã QR…</p>
<h2>Link theo dõi</h2>
<ul>
  <li>Mỗi kênh có mã riêng, từ đó tạo link tới trang tuyển dụng của chiến dịch, tới một tin cụ thể hoặc tới trang công ty. Link nào cũng tải được mã QR.</li>
  <li>Lượt bấm được đếm theo kênh và ngày mà không dùng cookie hay lưu địa chỉ IP.</li>
</ul>
<h2>Soạn bài đăng</h2>
<ul>
  <li>Chọn tin đưa vào bài và nơi link dẫn tới, rồi bấm <strong>Soạn bằng AI</strong> hoặc tự viết. Nội dung theo văn phong từng loại kênh và chỉ dùng dữ liệu công khai của tin.</li>
  <li>Sao chép nội dung đã chèn sẵn link, đăng tay rồi đánh dấu <strong>Đã đăng</strong>.</li>
  <li>Nhập chi phí theo kênh (quảng cáo, in ấn) để tính chi phí trên mỗi hồ sơ.</li>
</ul>
<h2>Đọc hiệu quả</h2>
<p>Tab <strong>Kênh &amp; nguồn</strong> so sánh người bấm, hồ sơ, tỷ lệ nộp, trúng tuyển và chi phí của từng kênh. Ở mỗi hồ sơ, bạn thấy dòng <em>Nguồn hồ sơ</em> cho biết ứng viên đến từ kênh nào hay từ nguồn tự nhiên.</p>""",
    },
    {
        'category': 'ntd-chien-dich-va-mang-xa-hoi',
        'slug': 'ket-noi-mang-xa-hoi-va-tu-dong-dang-bai',
        'type': GUIDE,
        'order': 12,
        'title': 'Kết nối mạng xã hội để tự động đăng bài tuyển dụng',
        'seo_description': 'Kết nối Fanpage Facebook, Instagram, Threads hoặc LinkedIn với ProCV để hẹn giờ đăng bài chiến dịch, tự thử lại và tự gỡ khi kết thúc.',
        'source_reference': 'docs/adr/adr-0021-campaign-facebook-page.md; docs/adr/adr-0025-campaign-social-networks.md',
        'body': """<p>ProCV có thể tự đăng bài của kênh chiến dịch lên <strong>Fanpage Facebook</strong>, <strong>Instagram</strong> (tài khoản doanh nghiệp, kết nối qua Facebook), <strong>Threads</strong> và <strong>LinkedIn</strong> (trang cá nhân).</p>
<h2>Kết nối tài khoản</h2>
<ol>
  <li>Vào <strong>Cài đặt tài khoản › Kết nối mạng xã hội</strong>.</li>
  <li>Chọn mạng, đăng nhập và cấp quyền trên trang của mạng xã hội đó, rồi chọn trang hoặc tài khoản muốn dùng.</li>
  <li>ProCV chỉ lưu mã truy cập đã mã hóa. Ngắt kết nối sẽ hủy các bài đang hẹn trên tài khoản đó.</li>
</ol>
<h2>Hẹn đăng và vòng đời bài</h2>
<ul>
  <li>Trong kênh tương ứng, chọn đăng ngay hoặc hẹn giờ; nội dung lấy từ bài đã soạn kèm link theo dõi và sửa được trước khi hẹn.</li>
  <li>Lỗi tạm thời được thử lại tự động; đăng thành công thì kênh tự chuyển <em>Đã đăng</em> kèm link bài.</li>
  <li>Tạm dừng chiến dịch: bài hẹn chuyển <em>Hoãn</em>, bài đã đăng giữ nguyên. Hoàn tất hoặc hủy: bài đã đăng được gỡ; nếu mạng không cho gỡ, bạn nhận thông báo kèm link để tự gỡ.</li>
  <li>Kết nối hết hạn thì bạn được báo để kết nối lại; trong lúc đó kênh quay về chế độ sao chép và đăng tay.</li>
</ul>""",
    },
    {
        'category': 'ntd-ho-so-ung-vien-va-ai',
        'slug': 'xu-ly-ho-so-va-hoan-tac-quyet-dinh',
        'type': GUIDE,
        'order': 10,
        'title': 'Xử lý hồ sơ ứng tuyển và hoàn tác quyết định',
        'seo_description': 'Các trạng thái hồ sơ trên ProCV, cách chuyển trạng thái, cửa sổ hoàn tác 15 giây trước khi ứng viên được báo và tự động từ chối.',
        'source_reference': 'docs/01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md mục 7; site setting candidate_status_notify_delay_seconds; ADR-0028',
        'body': """<table>
  <thead><tr><th>Nhà tuyển dụng thấy</th><th>Ứng viên thấy</th></tr></thead>
  <tbody>
    <tr><td>Mới</td><td>Đã nộp hồ sơ</td></tr>
    <tr><td>Đã xem</td><td>Nhà tuyển dụng đã xem hồ sơ</td></tr>
    <tr><td>Phù hợp</td><td>Hồ sơ phù hợp</td></tr>
    <tr><td>Phỏng vấn</td><td>Mời phỏng vấn</td></tr>
    <tr><td>Trúng tuyển</td><td>Trúng tuyển</td></tr>
    <tr><td>Không phù hợp</td><td>Chưa phù hợp</td></tr>
  </tbody>
</table>
<ul>
  <li>Mở CV lần đầu tự chuyển <em>Mới</em> sang <em>Đã xem</em>. Bạn được bỏ qua bước nhưng không lùi trạng thái.</li>
  <li><strong>Trúng tuyển</strong> và <strong>Không phù hợp</strong> là kết quả cuối, cần xác nhận.</li>
  <li>Sau mỗi quyết định, bạn có khoảng <strong>15 giây</strong> (theo cấu hình hệ thống) để hoàn tác trước khi ứng viên được báo. Bấm nhanh nhiều trạng thái thì ứng viên chỉ nhận trạng thái cuối.</li>
  <li>Điểm đánh giá 1–5 và ghi chú nội bộ không bao giờ hiển thị với ứng viên.</li>
</ul>
<h2>Tự động từ chối</h2>
<p>Trong tin, bạn có thể bật tự động từ chối hồ sơ không được xử lý sau 14, 21, 28, 42 hoặc 56 ngày. Bạn được nhắc 3 ngày trước đó; hồ sơ đã có lịch phỏng vấn không bị tự từ chối.</p>""",
    },
    {
        'category': 'ntd-ho-so-ung-vien-va-ai',
        'slug': 'ai-xep-hang-ho-so-phu-hop-nhat',
        'type': GUIDE,
        'order': 11,
        'title': 'Sắp xếp hồ sơ theo mức phù hợp bằng AI',
        'seo_description': 'Dùng sắp xếp Phù hợp nhất và nút Xem vì sao để đọc điểm AI của từng hồ sơ, gồm kỹ năng khớp, còn thiếu và câu trích từ CV.',
        'source_reference': 'frontend/messages shared fit_*, employer-workspace employer_workspace_match_*; docs/07-algorithms/thuat-toan-ai.md',
        'body': """<p>Khi ứng viên đồng ý phân tích AI lúc nộp hồ sơ, ProCV chấm mức phù hợp giữa bản CV đã nộp và tin bằng mô hình AI tự vận hành.</p>
<h2>Xem và sắp xếp</h2>
<ul>
  <li>Cột <strong>Phù hợp</strong> hiện chip điểm trên 100 kèm mức: <em>Chưa phù hợp</em>, <em>Tương đối phù hợp</em>, <em>Phù hợp</em>, <em>Rất phù hợp</em>.</li>
  <li>Danh sách mặc định xếp hồ sơ mới nhất; chọn <strong>Phù hợp nhất</strong> để xếp theo điểm, lựa chọn này được nhớ cho lần sau.</li>
  <li>Bấm <strong>Xem vì sao</strong> để mở chi tiết: kỹ năng có trong CV kèm câu trích nguyên văn, kỹ năng còn thiếu, kinh nghiệm, học vấn, cấp bậc, ngoại ngữ.</li>
</ul>
<h2>Cách tính điểm</h2>
<p>Kỹ năng 40%, kinh nghiệm 30%, học vấn 10%, cấp bậc 10%, ngoại ngữ 10%; tiêu chí tin không yêu cầu hoặc CV không ghi thì không tính. CV khác lĩnh vực chỉ được tính một phần ở học vấn, cấp bậc và ngoại ngữ.</p>
<h2>Các nhãn đặc biệt</h2>
<ul>
  <li><em>Đang phân tích</em>: điểm sẽ hiện sau ít phút.</li>
  <li><em>Không tham gia AI</em>: ứng viên không đồng ý phân tích; hồ sơ vẫn hợp lệ, hãy đọc CV gốc.</li>
  <li><em>Chưa chấm được</em>: không đọc được nội dung CV hoặc tin.</li>
</ul>
<blockquote>Điểm chỉ để tham khảo. Hệ thống không tự loại hồ sơ nào; quyết định là của bạn.</blockquote>""",
    },
    {
        'category': 'ntd-ho-so-ung-vien-va-ai',
        'slug': 'tim-cv-va-moi-ung-vien-ket-noi',
        'type': GUIDE,
        'order': 12,
        'title': 'Tìm CV và mời ứng viên kết nối',
        'seo_description': 'Tìm ứng viên đang cho phép nhà tuyển dụng tìm kiếm, xếp theo mức phù hợp với một tin đang tuyển, lọc theo kỹ năng và gửi lời mời kết nối.',
        'source_reference': 'frontend/messages employer-workspace employer_workspace_search_*; route /candidate-search; AccessChannel.RECRUITER_SEARCH',
        'body': """<p><strong>Tìm CV</strong> giúp bạn chủ động tìm ứng viên trong số những người đã bật một CV cho phép nhà tuyển dụng tìm kiếm.</p>
<ol>
  <li>Chọn một <strong>tin đang tuyển</strong> làm mốc. Hệ thống xếp ứng viên theo mức phù hợp với tin đó.</li>
  <li>Thu hẹp bằng bộ lọc: từ khóa (có tất cả, có một trong, không có), tỉnh/thành muốn làm việc, ngành nghề mong muốn, ngoại ngữ, số năm kinh nghiệm, học vấn, chức danh hiện tại, trường đã học.</li>
  <li>Mở xem nhanh hồ sơ trích xuất: kinh nghiệm, dự án, học vấn, kỹ năng và số kỹ năng trùng với tin.</li>
  <li>Bấm mời để gửi <strong>lời mời kết nối</strong> về tin đang chọn; có thể chọn nhiều ứng viên và mời một lần.</li>
</ol>
<h2>Quyền riêng tư của ứng viên</h2>
<ul>
  <li>Hồ sơ ẩn danh: không có họ tên, ảnh, liên hệ hay tệp CV.</li>
  <li>Ứng viên đồng ý lời mời thì bạn nhắn tin được qua ProCV Connect; danh tính chỉ hiện khi họ ứng tuyển.</li>
  <li>Ứng viên từ chối thì bạn không mời lại được cho cùng tin.</li>
</ul>
<p>Tìm CV dùng cổng dữ liệu ứng viên: tài khoản cần được xác thực và DPA còn hiệu lực.</p>""",
    },
    {
        'category': 'ntd-ho-so-ung-vien-va-ai',
        'slug': 'kho-ung-vien-danh-sach-den-va-moi-danh-gia',
        'type': FAQ,
        'order': 13,
        'title': 'Kho ứng viên, danh sách đen và mời đánh giá dùng thế nào?',
        'seo_description': 'Lưu ứng viên tiềm năng, chặn ứng viên có thời hạn và mời người khác đánh giá hồ sơ bằng link cá nhân trên ProCV.',
        'source_reference': 'docs/01-phan-tich/dac-ta-chien-dich-va-tin-tuyen-dung.md mục 7',
        'body': """<h2>Kho ứng viên tiềm năng</h2>
<ul>
  <li>Lưu ứng viên kèm ghi chú và nhãn; ứng viên được báo và có thể rút khỏi kho. Mục lưu hết hạn sau 12 tháng.</li>
  <li>Khi chọn một tin mới, hệ thống xếp người trong kho theo độ tương đồng giữa tin họ từng nộp và tin mới, kèm lý do; bạn mời ứng tuyển được một lần cho mỗi tin.</li>
</ul>
<h2>Danh sách đen</h2>
<ul>
  <li>Chặn ứng viên kèm lý do, thời hạn 30, 90, 180 ngày hoặc vô thời hạn; có thể từ chối luôn các hồ sơ đang chờ.</li>
  <li>Danh sách áp dụng cho cả công ty. Ứng viên bị chặn chỉ thấy thông báo chung và không nộp được vào tin của công ty.</li>
  <li>Hệ thống cảnh báo khi một ứng viên nộp từ 5 tin của bạn trở lên trong 14 ngày.</li>
</ul>
<h2>Mời đánh giá</h2>
<p>Bấm <strong>Mời đánh giá</strong> trong tab <strong>Đánh giá</strong> của hồ sơ để tạo link cá nhân theo email cho trưởng bộ phận, đồng nghiệp hoặc chuyên gia bên ngoài. Người nhận không cần tài khoản, không thấy thông tin liên hệ của ứng viên hay phiếu của người khác. Chi tiết ở <a href="/tro-giup/ntd-phong-van-va-danh-gia/moi-nguoi-cham-danh-gia-ung-vien">Mời người chấm đánh giá ứng viên</a>.</p>""",
    },
    {
        'category': 'ntd-procv-connect',
        'slug': 'bat-dau-nhan-tin-voi-ung-vien',
        'type': GUIDE,
        'order': 10,
        'title': 'Bắt đầu nhắn tin với ứng viên trên ProCV Connect',
        'seo_description': 'Ai được mở trò chuyện, gửi được nội dung gì và các quy tắc khóa, chặn, bàn giao tin trong ProCV Connect dành cho nhà tuyển dụng.',
        'source_reference': 'docs/01-phan-tich/dac-ta-procv-connect.md mục 3–4; docs/adr/adr-0032-procv-connect-messaging.md',
        'body': """<p>Bấm <strong>ProCV Connect</strong> trên thanh đầu trang của workspace để mở hộp thư. Mỗi cuộc trò chuyện gắn với một cặp tin tuyển dụng – ứng viên.</p>
<h2>Khi nào được mở trò chuyện?</h2>
<ul>
  <li>Bạn là người phụ trách tin, và ứng viên đã nộp hồ sơ vào tin hoặc đã đồng ý lời mời kết nối về tin đó.</li>
  <li>Tài khoản đã được xác thực và DPA còn hiệu lực; điều kiện này được kiểm ở mọi thao tác, không chỉ lúc mở.</li>
  <li>Mở từ panel hồ sơ ứng tuyển, từ Tìm CV hoặc danh sách ứng viên đã kết nối.</li>
</ul>
<h2>Gửi được gì?</h2>
<ul>
  <li>Tin nhắn chữ tối đa 2.000 ký tự, emoji, thẻ tin tuyển dụng khác của công ty.</li>
  <li>Tệp PDF, DOCX, PNG, JPG, WEBP tối đa 10 MB.</li>
  <li>Lịch hẹn phỏng vấn.</li>
</ul>
<h2>Các quy tắc cần biết</h2>
<ul>
  <li>Đổi trạng thái hồ sơ không sinh tin nhắn hệ thống; ứng viên đã được báo qua chuông.</li>
  <li>Hồ sơ đã được báo <em>Không phù hợp</em> thì cuộc trò chuyện chỉ còn đọc; <em>Trúng tuyển</em> vẫn nhắn được để trao đổi ngày đi làm.</li>
  <li>Công ty chặn ứng viên thì mọi cuộc trò chuyện với ứng viên đó bị khóa.</li>
  <li>Bàn giao tin cho đồng nghiệp thì người phụ trách mới tiếp quản ngay, lịch sử giữ nguyên.</li>
  <li>Quản trị viên không có màn hình đọc nội dung hội thoại.</li>
</ul>""",
    },
    {
        'category': 'ntd-procv-connect',
        'slug': 'dat-lich-phong-van-qua-procv-connect',
        'type': GUIDE,
        'order': 11,
        'title': 'Đặt lịch phỏng vấn, đổi giờ và hủy lịch',
        'seo_description': 'Gửi lịch phỏng vấn cho ứng viên trên ProCV: nơi đặt lịch, các trường cần nhập, nhiều vòng, cảnh báo trùng giờ, ứng viên phản hồi, đổi giờ, sửa và hủy lịch.',
        'source_reference': 'docs/02-tong-quan/luong-ung-tuyen-phong-van-ket-qua.md mục 7; docs/01-phan-tich/dac-ta-lich-phong-van.md; ADR-0043',
        'body': """<p>Chỉ <strong>người phụ trách tin</strong> (người đăng tin hoặc người được bàn giao) đặt và quản lý lịch phỏng vấn cho hồ sơ của tin đó.</p>
<h2>Đặt lịch ở đâu?</h2>
<ul>
  <li>Tab <strong>Phỏng vấn</strong> trong panel hồ sơ ứng tuyển, nút <strong>Đặt lịch phỏng vấn</strong> hoặc <strong>Thêm vòng phỏng vấn</strong>.</li>
  <li>Chuyển hoặc kéo hồ sơ sang cột <em>Phỏng vấn</em>. Muốn chỉ đổi trạng thái thì chọn <strong>Chỉ chuyển trạng thái, đặt lịch sau</strong>.</li>
  <li>Trang <strong>Lịch phỏng vấn</strong>: bấm một ngày hoặc nút đặt lịch, rồi chọn một hay nhiều hồ sơ đang xét (tối đa 20 hồ sơ một lần, mỗi hồ sơ một giờ riêng).</li>
</ul>
<h2>Các trường trong form</h2>
<table>
  <thead><tr><th>Trường</th><th>Ghi chú</th></tr></thead>
  <tbody>
    <tr><td>Ngày, giờ bắt đầu</td><td>Ít nhất 5 phút sau thời điểm hiện tại</td></tr>
    <tr><td>Thời lượng</td><td>15 đến 480 phút, mặc định 60</td></tr>
    <tr><td>Hình thức</td><td>Trực tiếp (bắt buộc địa điểm), Trực tuyến (bắt buộc link họp https://…) hoặc Điện thoại</td></tr>
    <tr><td>Tên vòng</td><td>Không bắt buộc, ví dụ <em>Phỏng vấn kỹ thuật</em>; để trống thì hiển thị <em>Vòng 1</em>, <em>Vòng 2</em>…</td></tr>
    <tr><td>Ghi chú cho ứng viên</td><td>Cần mang gì, gặp ai, cách vào phòng họp; hiện trên thẻ mời và tệp lịch</td></tr>
    <tr><td>Ghi chú nội bộ</td><td>Câu hỏi cần đào sâu, điểm cần lưu ý; chỉ người trong công ty thấy, <strong>không bao giờ</strong> gửi ứng viên</td></tr>
    <tr><td>Người chấm</td><td>Tối đa 10 email mỗi vòng; xem <a href="/tro-giup/ntd-phong-van-va-danh-gia/moi-nguoi-cham-danh-gia-ung-vien">Mời người chấm đánh giá</a></td></tr>
  </tbody>
</table>
<h2>Cảnh báo trùng giờ</h2>
<ul>
  <li>Hai vòng của <strong>cùng một hồ sơ</strong> chồng giờ: không lưu được.</li>
  <li>Bạn hoặc một người chấm đã có buổi khác trong công ty vào giờ đó: form hiện cảnh báo ghi rõ người, vị trí và người phụ trách; bạn vẫn lưu được nếu chấp nhận.</li>
</ul>
<h2>Sau khi gửi lịch</h2>
<ol>
  <li>Thẻ mời được gửi vào cuộc trò chuyện ProCV Connect với ứng viên (tự mở nếu chưa có).</li>
  <li>Vòng đầu tiên chuyển hồ sơ sang <em>Phỏng vấn</em> và báo ứng viên ngay. Từ vòng 2 trở đi, ứng viên nhận thông báo và email mời ngay.</li>
  <li>Buổi ở trạng thái <em>Chờ xác nhận</em> cho tới khi ứng viên trả lời.</li>
</ol>
<table>
  <thead><tr><th>Ứng viên</th><th>Kết quả</th></tr></thead>
  <tbody>
    <tr><td>Nhận lịch</td><td><em>Đã xác nhận</em>. Bạn và ứng viên nhận email kèm tệp <code>.ics</code>; email mời người chấm (nếu bạn bật) được gửi lúc này.</td></tr>
    <tr><td>Từ chối</td><td><em>Đã từ chối</em>; link chấm của vòng bị thu hồi. Bạn gửi lịch khác hoặc ra kết quả.</td></tr>
    <tr><td>Xin đổi giờ</td><td><em>Xin đổi giờ</em> kèm khung giờ ứng viên rảnh. Trang Lịch phỏng vấn hiện dải nhắc <strong>Xem và đổi giờ</strong>.</td></tr>
  </tbody>
</table>
<p>Lịch ứng viên đã nhận là đã chốt: ứng viên muốn đổi sẽ nhắn bạn trong ProCV Connect, bạn quyết định có đổi hay không.</p>
<h2>Đổi giờ, sửa, hủy</h2>
<ul>
  <li><strong>Đổi giờ</strong>: dùng khi đổi thời gian hoặc hình thức. Lịch mới thay vòng cũ, ứng viên xác nhận lại; link chấm được giữ nguyên và chuyển sang giờ mới.</li>
  <li><strong>Sửa</strong>: tên vòng, ghi chú, địa điểm, link họp; không cần ứng viên xác nhận lại. Đổi địa điểm hoặc link họp thì ứng viên và người chấm nhận email cập nhật.</li>
  <li><strong>Hủy lịch</strong>: kèm lời nhắn tùy chọn; ứng viên được báo ngay, link chấm bị thu hồi, tệp lịch đã gửi được hủy.</li>
</ul>
<p>Ứng viên chưa trả lời thì sao? Xem <a href="/tro-giup/ntd-phong-van-va-danh-gia/ung-vien-chua-tra-loi-lich-phong-van">Ứng viên chưa trả lời lịch phỏng vấn</a>. Hệ thống nhắc ứng viên và bạn trước 24 giờ và 1 giờ với buổi đã xác nhận.</p>""",
    },
    {
        'category': 'ntd-du-lieu-ca-nhan-va-dpa',
        'slug': 'hai-loai-thoa-thuan-du-lieu-ca-nhan',
        'type': GUIDE,
        'order': 10,
        'title': 'Hai loại thỏa thuận dữ liệu cá nhân nhà tuyển dụng cần hoàn thành',
        'seo_description': 'Phân biệt văn bản xử lý dữ liệu cá nhân ứng viên – nhà tuyển dụng và DPA với nền tảng ProCV theo Nghị định 13/2023/NĐ-CP.',
        'source_reference': 'docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 6; Nghị định 13/2023/NĐ-CP',
        'body': """<p>Hồ sơ ứng viên chứa nhiều dữ liệu cá nhân, nên Nghị định 13/2023/NĐ-CP yêu cầu việc xử lý phải có căn cứ và đúng mục đích. Trên ProCV, nhà tuyển dụng hoàn thành hai mốc độc lập tại trang <strong>Bảo vệ dữ liệu cá nhân</strong> trong cài đặt tài khoản.</p>
<h2>1. Văn bản xử lý dữ liệu cá nhân ứng viên – nhà tuyển dụng</h2>
<ul>
  <li>Văn bản thể hiện việc ứng viên đồng ý cho nhà tuyển dụng thu thập, lưu trữ và sử dụng dữ liệu cá nhân cho mục đích tuyển dụng.</li>
  <li>Tải lên tệp DOCX hoặc PDF tối đa 5 MB; quản trị viên duyệt thủ công. Thay tệp thì trạng thái duyệt bắt đầu lại.</li>
  <li>Văn bản gắn với tài khoản của bạn, không kế thừa từ người khác hay từ công ty cũ.</li>
</ul>
<h2>2. DPA với nền tảng ProCV</h2>
<ul>
  <li>Đọc và bấm đồng ý đúng phiên bản DPA hiện hành.</li>
  <li>Mỗi lần đồng ý được lưu lại làm bằng chứng gồm phiên bản, thời điểm và phiên đăng nhập.</li>
  <li>Khi ProCV ban hành phiên bản mới, bạn cần đồng ý lại.</li>
</ul>
<p>Cam kết chung: chỉ dùng dữ liệu ứng viên cho tuyển dụng, không chia sẻ cho bên thứ ba ngoài mục đích này và xóa khi không còn cần thiết.</p>""",
    },
    {
        'category': 'ntd-du-lieu-ca-nhan-va-dpa',
        'slug': 'trang-thai-dpa-va-quyen-truy-cap',
        'type': FAQ,
        'order': 11,
        'title': 'Trạng thái DPA ảnh hưởng thế nào đến đăng tin và dữ liệu ứng viên?',
        'seo_description': 'Ý nghĩa các trạng thái DPA trên ProCV và tính năng nào bị khóa khi DPA chưa đồng ý hoặc không còn là phiên bản hiện hành.',
        'source_reference': 'docs/01-phan-tich/dac-ta-nha-tuyen-dung.md mục 6 và 11',
        'body': """<table>
  <thead><tr><th>Trạng thái</th><th>Workspace</th><th>Đăng tin, dữ liệu ứng viên</th></tr></thead>
  <tbody>
    <tr><td>Còn hiệu lực (đúng phiên bản hiện hành)</td><td>Mở</td><td>Mở</td></tr>
    <tr><td>Phiên bản cũ hoặc chưa có bằng chứng phiên bản</td><td>Mở</td><td>Khóa</td></tr>
    <tr><td>Chưa đồng ý</td><td>Khóa</td><td>Khóa</td></tr>
  </tbody>
</table>
<ul>
  <li>Khi dữ liệu ứng viên bị khóa, bạn vẫn thấy số liệu tổng hợp, nhưng tên, email, ảnh, CV và lịch sử của ứng viên bị ẩn.</li>
  <li>Đồng ý phiên bản DPA hiện hành sẽ mở lại dữ liệu ứng viên và quyền đăng tin.</li>
</ul>""",
    },
    {
        'category': 'ntd-phong-van-va-danh-gia',
        'slug': 'trang-lich-phong-van-va-xuat-lich',
        'type': GUIDE,
        'order': 10,
        'title': 'Dùng trang Lịch phỏng vấn và xuất lịch Excel/PDF',
        'seo_description': 'Xem mọi buổi phỏng vấn của bạn hoặc cả công ty theo tháng hay danh sách, lọc theo trạng thái, đọc nhanh CV và xuất lịch Excel, PDF A4 kèm mã QR.',
        'source_reference': 'docs/02-tong-quan/luong-ung-tuyen-phong-van-ket-qua.md mục 1, 7.1, 7.8, 7.10; frontend/src/pages/employer/interview',
        'body': """<p>Mở <strong>Lịch phỏng vấn</strong> trên thanh điều hướng của workspace. Mọi buổi hẹn đặt từ hồ sơ, từ ProCV Connect hay ngay trên trang đều hiện ở đây.</p>
<h2>Xem và lọc</h2>
<ul>
  <li>Ô số liệu đầu trang: số buổi <em>Hôm nay</em>, <em>Tuần này</em>, <em>Tháng này</em> và số buổi <em>Chờ ứng viên xác nhận</em>.</li>
  <li><strong>Phạm vi</strong>: <em>Của tôi</em> (buổi bạn phụ trách) hoặc <em>Cả công ty</em>. Buổi của thành viên khác chỉ xem được giờ, ứng viên, vị trí, người phụ trách và người chấm; không thấy liên hệ ứng viên, không thao tác được.</li>
  <li><strong>Kiểu xem</strong>: lưới <em>Tháng</em> hoặc <em>Danh sách</em>; lọc theo khoảng thời gian, trạng thái, thành viên và ô tìm theo tên ứng viên, vị trí, vòng.</li>
  <li>Bấm một buổi để mở khung xem nhanh: CV gốc, hồ sơ trích xuất, ghi chú, người chấm, nút <strong>Tham gia</strong> (buổi trực tuyến), <strong>Đổi giờ</strong>, <strong>Sửa</strong>, <strong>Hủy lịch</strong> và ô đánh giá.</li>
</ul>
<h2>Trạng thái một buổi</h2>
<table>
  <thead><tr><th>Nhãn</th><th>Ý nghĩa</th></tr></thead>
  <tbody>
    <tr><td>Chờ xác nhận</td><td>Đã gửi, ứng viên chưa trả lời</td></tr>
    <tr><td>Xin đổi giờ</td><td>Ứng viên đề nghị giờ khác, chờ bạn gửi giờ mới</td></tr>
    <tr><td>Đã xác nhận → Đang diễn ra → Đã diễn ra</td><td>Ứng viên đã nhận; nhãn đổi theo giờ thực tế</td></tr>
    <tr><td>Quá giờ, chưa trả lời</td><td>Lời mời hết hạn và sẽ tự hủy</td></tr>
    <tr><td>Đã từ chối / Đã hủy / Đã thay bằng lịch mới</td><td>Buổi không còn hiệu lực, giữ lại để tra cứu</td></tr>
  </tbody>
</table>
<p>Buổi kết thúc sớm hơn dự kiến: bấm <strong>Kết thúc &amp; đánh giá</strong> trong khung xem nhanh để mở đánh giá ngay.</p>
<h2>Xuất lịch</h2>
<p>Nút <strong>Xuất lịch</strong> tải lịch theo khoảng ngày, có thể bỏ buổi đã hủy, từ chối hoặc quá hạn.</p>
<ul>
  <li>Ba phạm vi: buổi bạn phụ trách, cả công ty, hoặc theo một người chấm (email) để đưa họ lịch riêng.</li>
  <li><strong>Tải Excel</strong> hoặc <strong>Tải PDF</strong> khổ A4 ngang nhóm theo ngày, kèm mã QR mở link chấm.</li>
  <li>Liên hệ ứng viên chỉ có ở buổi bạn phụ trách. Xuất lịch không tạo link mới và không gửi email; mỗi lần xuất được ghi nhật ký truy cập dữ liệu cá nhân.</li>
</ul>""",
    },
    {
        'category': 'ntd-phong-van-va-danh-gia',
        'slug': 'moi-nguoi-cham-danh-gia-ung-vien',
        'type': GUIDE,
        'order': 11,
        'title': 'Mời người chấm đánh giá hồ sơ và từng vòng phỏng vấn',
        'seo_description': 'Mẫu phiếu đánh giá, chấm sàng lọc CV và chấm theo vòng, mời người chấm bằng link cá nhân theo email, nhắc, thu hồi và nhập phiếu thay trên ProCV.',
        'source_reference': 'docs/02-tong-quan/luong-ung-tuyen-phong-van-ket-qua.md mục 6, 8, 12.3; ADR-0045',
        'body': """<p>Tab <strong>Đánh giá</strong> của hồ sơ gom mọi phiếu theo chặng: <em>Sàng lọc hồ sơ</em> (trước phỏng vấn) và từng vòng phỏng vấn, kèm tiến độ, điểm trung bình và đề xuất. Ứng viên không bao giờ thấy phiếu.</p>
<h2>Mẫu phiếu</h2>
<ul>
  <li><strong>Đề xuất</strong> (bắt buộc): Rất nên tuyển, Nên tuyển, Chưa nên hoặc Không nên.</li>
  <li><strong>Điểm</strong> 1–5 sao, <strong>Điểm mạnh</strong> và <strong>Điều còn băn khoăn</strong> (không bắt buộc).</li>
</ul>
<h2>Ai chấm, chấm khi nào?</h2>
<table>
  <thead><tr><th>Người chấm</th><th>Sàng lọc hồ sơ</th><th>Vòng phỏng vấn</th></tr></thead>
  <tbody>
    <tr><td>Bạn (người phụ trách)</td><td>Bất cứ lúc nào khi hồ sơ còn mở</td><td>Từ giờ bắt đầu của vòng đã xác nhận</td></tr>
    <tr><td>Người được mời qua email</td><td>Ngay khi nhận link</td><td>Đọc CV ngay để chuẩn bị; gửi phiếu từ giờ bắt đầu</td></tr>
    <tr><td>Người chỉ nhận xét miệng</td><td colspan="2">Bạn bấm <strong>Nhập đánh giá thay</strong> và ghi tên người nhận xét; phiếu mang nhãn <em>HR nhập thay</em> (vòng phỏng vấn: sau khi buổi kết thúc)</td></tr>
  </tbody>
</table>
<p>Mỗi người một phiếu cho mỗi chặng và sửa được về sau. Ô <strong>Ghi chú riêng</strong> chỉ người phụ trách thấy và tự lưu.</p>
<h2>Mời người chấm</h2>
<ol>
  <li>Bấm <strong>Mời đánh giá</strong> (tab Đánh giá hoặc chi tiết vòng), chọn <strong>Đánh giá cho</strong>: hồ sơ hoặc một vòng. Khi đặt lịch, bạn cũng nhập người chấm ngay trong form.</li>
  <li>Nhập họ tên và email, tối đa 10 người một lần. Đồng nghiệp trong công ty cũng được mời bằng email như người ngoài.</li>
  <li>Bật <strong>Gửi email mời</strong> để ProCV gửi thư; để tắt thì bấm <strong>Tạo link</strong> và tự sao chép gửi qua Zalo, Teams… Lời nhắn là tùy chọn.</li>
</ol>
<ul>
  <li>Email sai cấu trúc, gõ nhầm tên miền (gợi ý sửa <code>gmial.com</code>), email của ứng viên hoặc của chính bạn đều bị chặn.</li>
  <li>Mời lại cùng email cho cùng chặng sẽ trả lại link cũ, không tạo link thứ hai.</li>
  <li>Với vòng chưa được ứng viên xác nhận, email mời chờ tới khi ứng viên nhận lịch (kèm tệp <code>.ics</code> cho người chấm). Người chấm đã nhận email mời sẽ được báo khi đổi giờ, đổi địa điểm hoặc hủy buổi.</li>
</ul>
<h2>Người chấm thấy gì?</h2>
<p>Link cá nhân dạng <code>/d/…</code>, không cần đăng nhập, gồm ba tab: thông tin hồ sơ (CV đã nộp và hồ sơ trích xuất), đánh giá AI (nếu ứng viên đồng ý) và thông tin tuyển dụng. Họ không thấy liên hệ của ứng viên và phiếu của người khác. Link sai, hết hạn hay đã thu hồi đều báo không tìm thấy.</p>
<h2>Theo dõi, nhắc và thu hồi</h2>
<ul>
  <li>Mỗi người có trạng thái <em>Chưa mở link</em>, <em>Đã mở N lần</em>, <em>Đã gửi phiếu</em>. Phiếu đầu tiên của người chấm báo về chuông của bạn.</li>
  <li><strong>Nhắc</strong>: gửi email cho người chưa chấm, tối đa 1 lần mỗi 24 giờ; với vòng phỏng vấn chỉ nhắc được sau khi buổi kết thúc.</li>
  <li>Hệ thống tự mời bạn chấm khi buổi kết thúc và nhắc một lần sau 24 giờ cho những ai còn thiếu phiếu.</li>
  <li><strong>Thu hồi</strong>: link hết tác dụng ngay, phiếu đã gửi vẫn giữ.</li>
  <li>Hạn link: chấm sàng lọc do bạn chọn (mặc định 7 ngày, tối đa 30); link vòng hết hạn 7 ngày sau khi buổi kết thúc. Hồ sơ có kết quả thì mọi link bị thu hồi.</li>
</ul>
<blockquote>Phiếu chỉ để tham khảo, không chặn hay tự ra quyết định. Khi bạn ra kết quả, hộp xác nhận cho biết đã có bao nhiêu phiếu và còn ai chưa chấm.</blockquote>""",
    },
    {
        'category': 'ntd-phong-van-va-danh-gia',
        'slug': 'ung-vien-chua-tra-loi-lich-phong-van',
        'type': FAQ,
        'order': 12,
        'title': 'Ứng viên chưa trả lời hoặc xin đổi giờ phỏng vấn thì sao?',
        'seo_description': 'ProCV nhắc ứng viên trả lời lịch, báo bạn 2 giờ trước giờ hẹn và tự hủy lời mời quá giờ; cách xử lý khi ứng viên xin đổi giờ hoặc muốn đổi lịch đã nhận.',
        'source_reference': 'docs/02-tong-quan/luong-ung-tuyen-phong-van-ket-qua.md mục 7.4, 7.7, 16.3, 16.4',
        'body': """<h2>Lời mời chưa được trả lời</h2>
<ul>
  <li>Ứng viên được nhắc trả lời <strong>một lần</strong>, khoảng 24 giờ trước giờ hẹn (lịch gửi sát giờ thì nhắc ở nửa thời gian còn lại).</li>
  <li>Bạn nhận chuông <strong>2 giờ trước</strong> giờ hẹn nếu ứng viên vẫn chưa trả lời.</li>
  <li>Qua giờ hẹn, buổi tự hủy: ứng viên nhận email lịch đã thay đổi, link chấm bị thu hồi. Bạn không phải dọn tay; muốn hẹn lại thì gửi lịch mới.</li>
</ul>
<h2>Ứng viên xin đổi giờ</h2>
<ul>
  <li>Trang Lịch phỏng vấn hiện dải <em>N ứng viên đang xin đổi giờ phỏng vấn</em>; bấm <strong>Xem và đổi giờ</strong>.</li>
  <li>Form đổi giờ điền sẵn thông tin cũ và lời nhắn của ứng viên. Giờ mới chỉ thay vòng này, các vòng khác giữ nguyên.</li>
  <li>Không chốt giờ mới trước giờ hẹn cũ thì buổi cũng tự hủy như lời mời chưa trả lời.</li>
</ul>
<h2>Ứng viên đã nhận lịch rồi muốn đổi</h2>
<p>Lịch đã nhận là đã chốt, ứng viên không tự đổi được. Họ sẽ nhắn bạn trong ProCV Connect; nếu đồng ý, bạn dùng <strong>Đổi giờ</strong> (ứng viên xác nhận lại) hoặc <strong>Hủy lịch</strong>. Buổi giữ nguyên cho tới khi bạn thao tác.</p>
<h2>Ứng viên từ chối</h2>
<p>Buổi chuyển <em>Đã từ chối</em>, hồ sơ vẫn ở <em>Phỏng vấn</em>. Bạn có thể nhắn hỏi lý do, gửi lịch khác hoặc ra kết quả.</p>""",
    },
    {
        'category': 'ntd-phong-van-va-danh-gia',
        'slug': 'ra-ket-qua-sau-phong-van',
        'type': GUIDE,
        'order': 13,
        'title': 'Ra kết quả sau phỏng vấn và đóng hồ sơ',
        'seo_description': 'Báo trúng tuyển hoặc không phù hợp sau phỏng vấn, hoàn tác trong vài giây, điều gì xảy ra với các vòng chưa diễn ra, nhắc ra kết quả và khi ứng viên rút hồ sơ.',
        'source_reference': 'docs/02-tong-quan/luong-ung-tuyen-phong-van-ket-qua.md mục 4.3, 5.4, 9, 10, 11',
        'body': """<p>Sau giờ hẹn, buổi chuyển <em>Đã diễn ra</em> và có sẵn nút <strong>Trúng tuyển</strong> / <strong>Không phù hợp</strong>. Bạn cũng ra kết quả được từ panel hồ sơ như mọi trạng thái khác.</p>
<h2>Khi bạn bấm ra kết quả</h2>
<ol>
  <li>Hộp xác nhận cho biết số phiếu đánh giá đã có, số người chưa chấm và các vòng chưa diễn ra sẽ bị hủy.</li>
  <li>Bạn có khoảng <strong>15 giây</strong> để hoàn tác; lịch chưa bị đụng tới trong lúc này.</li>
  <li>Hết khoảng hoàn tác: ứng viên nhận thông báo và email kết quả. Các vòng chưa kết thúc bị hủy, link chấm bị thu hồi, người chấm đã nhận email mời được báo hủy, và cuộc trò chuyện có dòng <em>Hồ sơ đã có kết quả</em>.</li>
</ol>
<p>Vòng đã diễn ra cùng mọi phiếu chấm được giữ nguyên. Hồ sơ đã có kết quả không mở lại được; ứng viên muốn thử lại thì nộp hồ sơ mới.</p>
<h2>Nhắc ra kết quả</h2>
<ul>
  <li>Hồ sơ ở <em>Phỏng vấn</em> quá 3 ngày kể từ buổi gần nhất mà chưa có kết quả: bạn nhận chuông <em>Ứng viên đang chờ kết quả phỏng vấn</em> một lần, và email tổng hợp lúc 8:00 nếu chưa đọc (tắt được ở <strong>Nhắc việc hằng ngày</strong> trong cài đặt thông báo).</li>
  <li>Ứng viên cũng có thể bấm <strong>Nhắc NTD</strong> tối đa 2 lần.</li>
  <li>Hồ sơ đã phỏng vấn <strong>không bao giờ</strong> bị tự động từ chối.</li>
</ul>
<h2>Sau khi có kết quả</h2>
<ul>
  <li><em>Trúng tuyển</em>: vẫn nhắn tin được để trao đổi ngày đi làm, giấy tờ.</li>
  <li><em>Không phù hợp</em>: cuộc trò chuyện chỉ còn đọc. Bạn có thể lưu ứng viên vào kho tiềm năng cho vị trí sau.</li>
  <li>Nút đặt lịch, mời chấm, nhập phiếu thay đều tắt.</li>
</ul>
<h2>Ứng viên rút hồ sơ giữa chừng</h2>
<p>Bạn nhận chuông, các vòng chưa diễn ra bị hủy ngay và người chấm được báo. Nếu bạn vừa ra quyết định mà ứng viên chưa được báo, quyết định đó bị bỏ và ứng viên không bao giờ thấy.</p>
<h2>Người phụ trách rời công ty</h2>
<p>Owner chọn bàn giao tin cho thành viên khác: lịch, hồ sơ và cuộc trò chuyện chuyển theo. Tin không được bàn giao thì các vòng chưa diễn ra bị hủy và ứng viên được báo. Link chấm có email của người rời công ty bị thu hồi.</p>""",
    },
]
