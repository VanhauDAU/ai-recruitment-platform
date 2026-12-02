# Bản đồ sở hữu frontend theo module

Mỗi mục ghi một module nghiệp vụ nằm ở slice nào (page, widget, feature, entity),
public API của slice và những quy tắc riêng của module. Quy tắc chung về layer,
import và placement ở [`frontend/ARCHITECTURE.md`](../../frontend/ARCHITECTURE.md).
Khi thêm hoặc chuyển chỗ một slice, sửa mục tương ứng trong cùng PR.

## Cẩm nang nghề nghiệp

```text
app/router
  → pages/main/blog + pages/admin/Blog*
    → features/admin/content/edit-blog-post, manage-blog-content, manage-blog-tags
      → entities/content/blog, job
        → shared/api, shared/ui
```

- `entities/content/blog` sở hữu public/admin HTTP contract, formatter và renderer HTML
  đã sanitize dùng chung giữa trang ứng viên với preview admin.
- `shared/lib/sound-effects` là registry cho UI sound ngắn dùng lại được;
  `shared/ui/toast/ToastSoundEffect` preload và phát âm thanh theo semantic class của
  Sonner. Workflow chỉ chọn sound qua toast options; lỗi audio luôn best-effort,
  không được chặn submit, navigation hoặc cập nhật session.
- `features/admin/content/edit-blog-post` sở hữu autosave, optimistic revision, upload media,
  preview, chọn/tạo nhanh thẻ và workflow gửi/duyệt/gỡ bài.
  `features/admin/content/manage-blog-content` sở hữu các tab danh sách, danh mục và bài ghim;
  `features/admin/content/manage-blog-tags` sở hữu tab quản trị, ẩn, xóa và gộp thẻ. Page
  admin compose hai feature; các feature không import lẫn nhau.
- Page admin chỉ lấy `publicId` hoặc compose feature. Route blog admin dùng
  `blog.view`; action ghi và phát hành tiếp tục được backend khóa bằng
  `blog.manage`/`blog.publish`.

## Danh bạ công ty quản trị

```text
app/router + app/layouts
  → pages/admin/companies/Companies + CompanyDetail
    → widgets/admin/company-directory
      → entities/company/admin-company
        → shared/api
```

- `entities/company/admin-company` sở hữu HTTP contract chỉ đọc cho danh sách, chi tiết
  và roster NTD. `widgets/admin/company-directory` sở hữu bộ lọc, bảng và cách
  trình bày riêng của portal quản trị; page chỉ lấy route params rồi compose.
- Sidebar quản trị dùng cây `ADMIN_NAVIGATION` tham chiếu route bằng `routeRef`;
  leaf `access: { superuser: true }` bị lọc và nhánh rỗng bị bỏ từ leaf lên
  ancestor. Trạng thái pháp lý của công ty và
  trạng thái xác thực đại diện của từng NTD là hai contract độc lập.

## Danh bạ công ty công khai

```text
app/router
  → pages/main/companies
    → widgets/main/company-directory
      → entities/company/company
        → shared/api
```

- `/cong-ty` là route public canonical cho danh sách nổi bật;
  `/cong-ty/tim-kiem?keyword=...` sở hữu kết quả tìm kiếm và luôn `noindex` với
  canonical quay về `/cong-ty`. Search route thiếu `keyword` hoặc chỉ có khoảng
  trắng phải ở nguyên route và chỉ render header/form tìm kiếm; không render
  kết quả, empty state, sidebar và không phát request công ty nào. Page chỉ đọc
  route state, đăng ký metadata rồi compose widget; toàn bộ path/query key và
  HTTP contract công ty công khai thuộc `entities/company/company`. `keyword` là
  contract URL, còn entity/widget ánh xạ sang tham số API `q`.
- `entities/company/company` chỉ gọi prefix public `/api/public/companies/`. Không tái sử dụng
  `entities/company/admin-company` hoặc `entities/account/employer-profile`: hai slice đó có
  quyền và payload nội bộ khác. Public DTO không được chứa MST, email, điện
  thoại, địa chỉ có thể là nơi ở hộ kinh doanh, danh tính recruiter hoặc trạng
  thái kiểm duyệt nội bộ.
- Mọi surface “Công ty nổi bật” công khai, gồm danh bạ `/cong-ty` và khối tương
  ứng trên trang chủ, phải lấy request không có `q` từ `entities/company/company`; không
  dựng lại eligibility/rank ở page (job stats không còn trả danh sách công ty). Job stats trên trang chủ chỉ sở hữu thống kê nền tảng và ngành nghề.
- `widgets/main/company-directory` sở hữu tìm kiếm và trạng thái loading/empty/error.
  Request không có `q` chỉ render hữu hạn danh sách công ty nổi bật do API xáo
  thứ tự; không gắn observer hoặc nút tải thêm. Request có `q` phải trả mọi
  `Company` khớp tên công ty hoặc tên thương mại, không áp gate
  xác thực đại diện, logo, cover, ngành nghề hay việc làm của featured; frontend
  cũng không được lọc lại các kết quả này. Projection public-safe và quy tắc ẩn
  địa chỉ hộ kinh doanh vẫn do API bắt buộc thực thi. Search dùng cursor và tải
  trang kế tiếp qua `IntersectionObserver` chỉ trong cột kết quả bên
  trái. Tổng số kết quả luôn lấy từ `count` của trang tìm kiếm đầu tiên và được
  dùng trong tiêu đề; không suy ra từ số card đã tải. Khi search hoàn tất với
  `count = 0` và danh sách rỗng, widget chỉ giữ hero/form, không render toàn bộ
  section kết quả, empty state hoặc sidebar. Featured dùng grid ba cột có cover;
  search dùng card ngang một cột, không render cover, và desktop ghép sidebar
  hai cột logo-only “Nhà tuyển dụng hàng đầu” từ chính featured query. Search đi
  từ featured phải dùng lại shuffle đã có cho sidebar; direct search tải
  featured và search song song. Tablet và mobile xếp sidebar sau kết quả, không
  làm tràn viewport. Xóa keyword đưa
  search route về trạng thái input-only và không tự chuyển sang featured. Khi
  thực sự mount lại `/cong-ty`, page phải dùng request key mới để không flash
  hoặc tái dùng response sidebar cũ trong cache. Cover card featured cố định tỷ
  lệ nguồn `1024:480` (`aspect-ratio: 32/15`), khai báo dimensions/async decoding
  và lazy-load ảnh ngoài hàng đầu để tránh CLS; card ngoài viewport dùng
  `content-visibility` để giữ chi phí render phẳng. Hero featured và search dùng
  `<picture>` ưu tiên WebP, giữ PNG fallback, khai báo kích thước nguồn và chỉ
  eager-load illustration thuộc route hiện tại.
- `entities/company/company` sở hữu `CompanyLogo` và helper tên hiển thị
  (`companyDisplayName`, `companyInitial`) để danh bạ và trang chi tiết công ty
  dùng chung; widget không giữ bản sao. HTML rich text của mọi domain render
  qua `shared/ui/rich-text/RichContent` (luôn sanitize), nút chia sẻ trang dùng
  `shared/ui/ShareButtons`; container của nơi dùng quyết định bố cục.
- Mọi liên kết tới một công ty phải đi qua `companyDetailPath(slugOrCompany)`
  (thẻ danh bạ, sidebar nhà tuyển dụng hàng đầu, khối công ty nổi bật và dải
  logo trên trang chủ). Từ một tin tuyển dụng dùng `jobCompanyPath(job)` hoặc
  `companyDetailPath(job.company_slug)`: `slug` của tin là slug của chính tin
  đó, không phải của công ty. Chỉ khi không có slug (công ty bị tạm ẩn trả
  `company_slug = null`) helper mới lùi về danh bạ lọc theo tên; không tự nối
  chuỗi `/cong-ty/...` và không quay lại `/viec-lam?search=<tên>&search_by=company`.

## Trang công ty công khai

```text
app/router
  → pages/main/companies/CompanyDetail
    → widgets/main/public-company-profile
      → features/common/account/auth, saved-jobs, track-job-engagement, follow-company,
        report-company
        → entities/company/company, entities/company/company-report, entities/job/job,
          entities/account/session
          → shared/api, shared/ui

pages/main/account/FollowedCompanies
  → features/main/company/follow-company
    → entities/company/company, entities/account/session

pages/admin/companies/CompanyDetail
  → widgets/admin/company-directory (tab "Trang công khai")
    → entities/company/admin-company, entities/company/company

pages/admin/companies/CompanyReports
  → features/admin/company/review-company-reports
    → entities/company/company-report
```

- Một route, một read model (ADR-0017): `/cong-ty/:slug` đọc
  `GET /api/public/companies/<slug>/`. `tim-kiem` là segment tĩnh nên route tìm kiếm
  luôn thắng `:slug`; backend giữ nó làm slug dành riêng. Tab và bộ lọc là
  trạng thái URL trên cùng route (`?tab=viec-lam&q=&location=&page=`):
  `companyDetailPath()` sinh URL, `parseCompanyDetailQuery()` chuẩn hoá ngược
  lại, cả hai thuộc `entities/company/company`. Bộ lọc chỉ có nghĩa trong tab việc làm.
- `pages/main/companies/CompanyDetail` chỉ đọc slug và query, đăng ký metadata
  rồi compose widget. Page và widget cùng gọi `usePublicCompany(slug)`; React
  Query gộp thành một request. Metadata: title `<tên> tuyển dụng`, description
  từ khối giới thiệu, canonical là `canonical_path`, ảnh bìa rồi tới logo,
  `BreadcrumbList`. Chỉ `index` khi API trả `indexable`, site không tắt index
  và URL không mang tab/bộ lọc; trạng thái đang tải và 404 luôn `noindex`.
- **Bộ hiển thị rẽ nhánh theo `section.type`, không theo tên cột của
  `Company`.** `CompanyProfileView` (entity) render `sections[]` theo đúng thứ
  tự server trả và `sidebar[]` theo thứ tự cố định. Kiểu chưa biết bị bỏ qua
  lặng lẽ để backend thêm khối mà không vỡ client cũ; khối không còn nội dung
  sau khi sanitize thì không render cả tiêu đề. Frontend không giữ bản sao
  registry khối và không suy ra khối từ DTO danh bạ.
- Entity không import feature, widget hay entity khác, nên phần thân của khối
  `jobs` và `similar_companies` do nơi dùng truyền qua `slots` (khoá là
  `section.type`); không có slot thì khối không hiển thị. `heroActions`,
  `navigation` và `sidebarFooter` (hành động ít nổi bật dưới sidebar) là ba
  chỗ gắn còn lại; `focusType` thu cột chính về một kiểu
  khối (tab việc làm); `preview` dành cho bản xem trước nhúng trong trang khác.
  Trang công khai, xem trước của quản trị viên và (về sau) của nhà tuyển dụng
  đều dùng đúng bộ hiển thị này vì widget không được import lẫn nhau.
- `CompanyProfileView` là export lazy của `entities/company/company`. Router khởi tạo
  dùng hằng path từ barrel của entity này, nên mọi thứ barrel export tĩnh đều
  rơi vào bundle đầu: bộ hiển thị, gallery antd, sanitize HTML và stylesheet
  của nó phải đứng sau dynamic import, và nơi dùng bọc trong `Suspense`.
  `usePublicCompany` tải trước chunk đó song song với request dữ liệu. Không
  thêm UI nặng hay import CSS vào phần export tĩnh của barrel.
- Màu nhấn lấy từ `theme.accent` và chỉ tồn tại dưới dạng biến CSS cục bộ
  `--company-accent`, `--company-accent-hover`, `--company-accent-soft` trên
  phần tử gốc của bộ hiển thị; giá trị không phải mã hex rơi về màu thương
  hiệu. Màu nhấn chỉ tô chi tiết trang trí (dải nền hero khi thiếu ảnh bìa,
  vạch tiêu đề khối, chip lĩnh vực, gạch chân tab). Nút hành động của nền tảng
  giữ `--brand-primary`.
- Style mới của trang nằm trong `entities/company/company/ui/company-profile.css` và
  `widgets/main/public-company-profile/public-company-profile.css` (đi theo lazy
  chunk), không thêm utility Tailwind mới: CSS khởi tạo đã sát trần budget.
- `widgets/main/public-company-profile` sở hữu tải việc làm
  (`GET /api/public/jobs/?company=<public_id>`, lọc theo mã chứ không theo tên), facet
  tỉnh thành (chỉ tải khi mở tab việc làm), công ty cùng lĩnh vực, thẻ tin rút
  gọn không có logo/tên công ty, thanh CTA dính đáy trên màn hẹp, skeleton,
  trạng thái lỗi có thử lại và trạng thái 404. Thanh CTA gắn class
  `has-bottom-action-bar` lên `body` để nút nổi tự nâng lên. Widget ghép nút
  theo dõi vào hero (desktop) và thanh CTA (màn hẹp, đứng trước nút xem việc
  làm), nút báo cáo vào `sidebarFooter`; thanh CTA chỉ hiện khi có ít nhất một
  trong hai nút.
- `entities/account/session.useCandidateAudience()` là quy tắc duy nhất cho hành động
  dành cho ứng viên trên trang công khai: `guest` được mời đăng nhập qua
  `useLoginPrompt` (feature không import `features/common/account/auth`, nơi ghép truyền
  `onRequireLogin`), `candidate` thao tác trực tiếp, vai trò khác và phiên đang
  khôi phục không thấy nút.
- `features/main/company/follow-company` sở hữu HTTP contract `follow/` và
  `/api/candidate/followed-companies/`, hook `use-company-follow`, nút theo dõi
  kèm công tắc "Nhận email việc làm mới" và danh sách của trang
  `/tai-khoan/cong-ty-dang-theo-doi` (mục menu thuộc `entities/account/account`, luôn
  `noindex`). Mọi thay đổi áp lạc quan rồi hoàn tác khi lỗi trên ba cache: trạng
  thái của nút, `stats.follower_count` của read model trang công ty (hero ẩn số
  này khi bằng 0) và danh sách đang theo dõi. Dòng của danh sách truyền trạng
  thái đã có vào hook nên không đọc lại từng công ty. Danh sách dùng công tắc
  gốc của trình duyệt và phân trang tự dựng, form báo cáo import tĩnh: `Switch`,
  `Pagination` của antd ở một lazy entry nhỏ hoặc một chunk chỉ có `useMutation`
  làm bundler tách chunk dùng chung và cộng 0,5 đến 0,8 KiB vào bundle đầu.
- `entities/company/company-report` sở hữu HTTP contract gửi báo cáo của ứng viên, hàng
  chờ quản trị (`/api/admin/company-reports/`) và nhãn lý do/trạng thái.
  `features/main/company/report-company` sở hữu nút "Báo cáo thông tin sai" và form; danh
  sách "phần liên quan" là các khối của chính read model, bỏ
  khối do nền tảng sinh ra (`share`, `similar_companies`). Từ chối cả báo cáo
  (HTTP 400 `{"detail": "<chuỗi>"}`, ví dụ còn một báo cáo đang chờ) hiện ở đầu
  form thay vì toast.
- `features/admin/company/review-company-reports` sở hữu hàng chờ `/quan-tri/bao-cao-cong-ty`
  (mọi quản trị viên đều xem, kết luận và gỡ kết luận). Bộ lọc `status|reason|q|company`, `ordering` và
  `page` là trạng thái URL; mọi cột dữ liệu sort phía server theo whitelist
  `company_name, reason, detail, reporter_email, status, created_at`, nên phần
  liên quan hiển thị trong ô lý do chứ không thành cột riêng. Ghi chú là bắt
  buộc cho mọi quyết định; ô "Đồng thời tạm ẩn trang công ty" chỉ có khi xác
  nhận vi phạm. Gỡ kết luận đưa báo
  cáo về hàng chờ và không tự khôi phục trang đang tạm ẩn.
- Trang không bao giờ hiển thị mã số thuế, email, số điện thoại, địa chỉ hộ
  kinh doanh, danh tính recruiter hoặc trạng thái kiểm duyệt; frontend chỉ
  render những gì read model trả về. Công ty bị tạm ẩn trả 404 thật ở cả API
  lẫn SEO shell; React hiển thị trạng thái 404 nhưng không thay thế status HTTP.
- Tab quản trị "Trang công khai" đọc `public-page/` và có nút tạm ẩn/khôi phục
  cho mọi quản trị viên; lý do 10 đến 500 ký tự là bắt buộc. Backend vẫn là
  nơi quyết định quyền.

## Người dùng và nhà tuyển dụng quản trị

```text
app/router + app/layouts
  → pages/admin/accounts/Accounts + Recruiters + AccountDetail + RecruiterDetail
    → widgets/admin/account-management + widgets/admin/account-detail
      → entities/account/admin-account + entities/company/admin-employer-verification
        → shared/api
```

- `entities/account/admin-account` sở hữu DTO, API và query key. Mọi truy vấn danh sách
  từ frontend phải truyền `scope=users` hoặc `scope=recruiters`; query key phải
  chứa scope cùng toàn bộ filter, ordering và pagination.
- `widgets/admin/account-management` sở hữu hai cấu hình workspace riêng.
  `users` chỉ gồm ứng viên và quản trị viên; `recruiters` chỉ gồm tài khoản nhà
  tuyển dụng. Page chỉ chọn scope và compose widget.
- Workspace NTD xoay quanh một "việc cần làm" duy nhất cho mỗi tài khoản
  (`context.next_action.code`), backend tính bằng SQL nên lọc
  (`next_action=<mã>|admin_queue`), sắp xếp (`ordering=next_action`) và đếm
  (`summary.next_actions`) luôn khớp nhau. Frontend chỉ ánh xạ mã → nhãn, tông
  và CTA trong `entities/account/admin-account/model/recruiter-next-action.js`;
  ô phân khúc (`model/recruiter-segments.js`) là bộ lọc lưu sẵn, số trên ô
  bằng số dòng sau khi bấm. Bảng NTD giữ 6 cột theo thứ tự quyết định
  (NTD, Việc cần làm, Xác thực, Công ty, Tài khoản) cộng menu thao tác;
  `page_size` 20/40/60 nằm trên URL.
- Nhật ký tài khoản là timeline gộp nhiều nguồn ở backend
  (`GET /admin/accounts/:id/activity/?category=&before=&limit=`, phân trang con
  trỏ, `category_counts` ở trang đầu, tiêu đề tiếng Việt do backend trả).
  `AccountActivityTimeline` trong entity nhóm theo ngày địa phương
  ("Hôm nay", "Hôm qua", "Thứ Hai, 16/11/2026"), hiện giờ HH:mm và lọc theo
  nhóm qua `activity_category` trên URL; chế độ `compact` dùng cho tổng quan
  và xem nhanh. Tab cũ `?tab=profile` của NTD được chuyển về "Tổng quan".
- Trang chi tiết tài khoản: tab nằm trên nền trang, mọi khối nội dung dùng
  `DetailPanel` (lớp `.admin-panel`) của widget, không lồng card trong card.
  Trường hồ sơ hiển thị bằng `ProfileFieldGrid` (nhãn trên giá trị, lưới tự co);
  không quay lại `Descriptions bordered` cho hồ sơ dài.
- Quyền quản trị chỉ có hai cấp: `entities/account/admin-access.useAdminAccess(user)`
  trả `{ isSuperuser }` đọc từ `admin_access.is_superuser` của `/auth/me/`.
  Không có catalog permission, phòng ban hay chức danh. Chỉ superuser thấy tab
  "Tất cả người dùng", "Quản trị viên", "Lời mời quản trị", chi tiết tài khoản
  admin, cấm tài khoản, gỡ giữ tài nguyên, nhật ký toàn hệ thống và route có
  `requireSuperuser` (`/settings`); mọi nghiệp vụ khác mở cho mọi quản trị viên.
  `canAccessAdminRoute` chỉ đánh giá `requireSuperuser`; backend vẫn là nơi
  quyết định và trả `admin_permission_denied` khi từ chối.

## Mascot

```text
pages/main, features/common/account/auth
  → shared/ui/mascot
    → public/images/mascot

app/layouts/OnboardingLayout + pages/main/onboarding
  → widgets/main/onboarding-interview
    → features/speak-text, features/main/job/configure-job-preferences
    → shared/ui/mascot, shared/hooks/use-progressive-reply
```

- `shared/ui/mascot` sở hữu rig trình bày không biết domain, scene empty-state và
  animation CSS. Mọi layer asset giữ canvas 500×500; thứ tự render là shadow,
  body, tay phải, tay trái, đạo cụ, bàn tay trước, đầu, mắt và miệng. Pose cầm
  đạo cụ hai tay (`checklist`) khai `front` dạng mảng hai bàn tay. Mắt chớp và
  miệng nói đều dùng cặp animation nghịch đảo để không bao giờ chồng hai khẩu
  hình hoặc hai bộ mắt. Animation phải tắt khi người dùng bật
  `prefers-reduced-motion`.
- Cổng ứng viên không có widget trợ lý/chatbot nổi; widget
  `candidate-assistant` (kịch bản tĩnh) đã gỡ 2026-11-14. Nếu mở lại epic
  chatbot, dựng widget mới theo [đặc tả](../07-algorithms/chatbot-ung-vien-faq.md).
- `widgets/main/onboarding-interview` sở hữu cuộc phỏng vấn onboarding: kịch bản
  tĩnh, state machine năm bước và bản đồ trạng thái mascot. Widget compose
  `configure-job-preferences`; bước phỏng vấn giữ nguyên tên trường và payload
  `PUT` của form một trang.
- `shared/hooks/use-progressive-reply` sở hữu hiệu ứng typewriter của
  onboarding; giữ ở `shared` vì không biết domain và dùng lại được cho chat sau.
- WebP trong `public/images/mascot` được tái tạo bằng
  `npm run build:mascot-assets -- --src <folder>`; không commit PNG nguồn hoặc
  các ảnh `states/` có thể dựng lại bằng rig.
- URL là nguồn chuẩn cho tab, filter, ordering và page. Lời mời quản trị dùng
  namespace `invite_*`, hàng chờ xác thực NTD dùng `verify_*`; tham số không
  tương thích phải được bỏ khi chuyển tab.
- `/quan-tri/tai-khoan/:publicId` là route canonical của ứng viên/admin;
  `/quan-tri/nha-tuyen-dung/:publicId` là route canonical của NTD. Route chi tiết
  phải chuyển bằng `replace` khi role không khớp và giữ `pathname + search` của
  nguồn điều hướng nội bộ để nút quay lại khôi phục đúng workspace.
- Summary tài khoản, NTD và công ty là aggregate phía server theo cấp quản trị,
  không được suy ra từ `results` của một trang phân trang. Trạng thái pháp lý
  công ty, xác thực đại diện NTD và vai trò owner/member là ba contract riêng.

## CV Builder

```text
app/router
  → pages/main/cv-templates, pages/main/cvs, pages/main/account/MyCvs
    → widgets/main/cv-save-success
      → features/main/cv/export-cv-pdf, update-recruiter-visibility
    → features/main/cv/create-cv-from-template, edit-cv-draft, view/export-cv-version
      → entities/cv/cv-template, entities/cv/cv
        → shared/api, shared/ui
```

- `entities/cv/cv-template` sở hữu API đọc catalogue, normalization màu và UI card
  domain. `colors[]` từ API là nguồn chuẩn; page/feature không tự tạo palette.
- `features/main/cv/create-cv-from-template` sở hữu chọn nguồn, sample preview và POST
  create. Position picker đọc taxonomy qua entity `cv-template`, dùng
  `position_public_id` làm value và chỉ hiển thị `name_vi`; preview document
  được resolve ở backend, frontend không dịch hoặc ghép content. Màu được chọn
  là input của workflow, không phải state toàn app.
- `features/common/cv/edit-cv-draft` sở hữu autosave/history/section/layout editing;
  `entities/cv/cv` sở hữu canonical document, rich-text model, renderer contract,
  pagination đo DOM và read-only document surface. Feature chỉ thay leaf bằng
  inline editor, điều phối DnD/panel/pending-edit flush; không tự compose
  template hoặc sample.
- Asset avatar/background chỉ đi qua public ID trong canonical document;
  `entities/cv/cv` sở hữu DTO/API asset, response resolve qua `assets` map. Storage
  key và URL công khai không được đưa vào document JSON.
- `pages/main/cv-templates` chỉ lấy locale/route params và compose catalogue,
  detail, source panel/modal. `pages/main/cvs/CvEditor.jsx` chỉ lấy `publicId`
  rồi compose editor feature.
- `pages/main/cvs/CvSaveSuccess.jsx` chỉ lấy route param/navigation state và
  compose widget. Widget đọc CV/job domain qua public entity API; download và
  recruiter consent là feature độc lập. Preview trang này render immutable
  version từ response `save-version` bằng `CvDocumentPreview` ở vùng capture,
  chuyển trang A4 đầu tiên thành Blob và chỉ hiển thị bằng thẻ `<img>`. Vì vậy
  ảnh dùng đúng renderer/assets của editor; direct reload lấy đích danh
  `latest_version_public_id`. Private thumbnail là artifact nền cho card/catalog,
  không chặn trang thành công. Nhãn phù hợp chỉ đọc `match_score/is_high_match`
  từ backend, không tự suy diễn trong page.
- `pages/main/account/MyCvs.jsx` là owner-local account UI; nó chỉ gọi public
  API `entities/cv/cv` (V2 metadata/hard-delete/import/duplicate/share), không
  gọi HTTP client trực tiếp hoặc contract V1. CTA chỉ xuất hiện khi backend
  workflow tồn tại; không dùng timeout/local state để mô phỏng thành công.
- Backend compatibility fields như `theme_color`/`color_variants` có thể tồn
  tại trong response lúc dual-read, nhưng frontend mới không được dùng chúng để
  dựng nhiều màu giả khi `colors[]` đã có.

## Job application

```text
pages/main/jobs/JobDetail
  → features/main/application/apply-for-job
    → entities/application/application, entities/cv/cv
      → shared/api
```

- `entities/application/application` chỉ sở hữu application HTTP contract V2; không chứa
  lựa chọn CV hoặc state modal.
- `features/main/application/apply-for-job` sở hữu tải CV/version, cảnh báo publish và submit
  explicit `version_public_id`. Page chỉ kiểm tra session/role rồi mở feature.
  CV tải lên phải chờ `waitForCvImport` xong mới nộp; CV có
  `application_ready=false` bị khóa (server cũng chặn).

## Xem độ phù hợp CV–tin

```text
pages/main/jobs/JobDetail (placement="sidebar": slot dưới thông tin công ty ở JobDetailSidebar, từ 1024 px;
                          placement="inline": ngay dưới JobHero, dưới 1024 px)
  → features/main/application/analyze-job-fit
    → entities/cv/cv (CvChoice, getMyCvs), entities/system/site-settings
      → shared/api, shared/ui/mascot
```

- Page quyết định ai được mở (`beforeOpen` = mời đăng nhập/chặn tài khoản không
  phải ứng viên) và chỉ gắn thẻ cho tin còn nhận hồ sơ; feature tự ẩn khi site
  setting `ai_job_match_enabled` tắt.
- `features/main/application/analyze-job-fit` sở hữu API `/api/candidate/matching/analyses/`, poll 800 ms
  khi `queued`/`processing`, trình bày kết quả (thước bốn mức 50/65/80, tiêu chí,
  kỹ năng kèm câu bằng chứng, yêu cầu, gợi ý, câu "không phải quyết định tuyển
  dụng"). Không tự suy điểm ở frontend; mọi số và câu chữ lấy từ `result_json`.
- Hộp thoại tải trễ (`React.lazy`). Style nằm trong `job-fit-trigger.css` (chunk
  của trang) và `job-fit.css` (chunk hộp thoại), không dùng utility Tailwind mới
  để không tăng CSS khởi tạo. Chuyển động tắt theo `prefers-reduced-motion`.
- `CvChoice` thuộc `entities/cv/cv/ui`, dùng chung cho `apply-for-job` và
  `analyze-job-fit` (feature không import nhau).
- Từ vựng của mức phù hợp nằm ở `entities/application/job-fit` và dùng chung cho hai
  cổng: bốn mức và mốc điểm (`FIT_BANDS`, `bandOf`), nhãn tiêu chí, nhãn độ tin cậy,
  câu tóm tắt tiêu chí dựng từ `components[].detail` (`criterionSummary`, dịch được).
  Entity còn có `FitScoreChip` (điểm + mức trên một dòng, hoặc lý do chưa có điểm) và
  `FitBreakdown` (bản chi tiết gọn một cột). Hộp thoại của ứng viên giữ phần trình bày
  riêng (mascot, thước bốn dải, gợi ý sửa CV) nhưng lấy nhãn từ entity này. Chuỗi ở
  `messages/shared` với tiền tố `fit_`; style `job-fit.css` tiền tố `fit-`, một màu
  nhấn thương hiệu, hổ phách chỉ cho kỹ năng bắt buộc còn thiếu, mức thể hiện bằng chữ.
- Cùng entity có `ExtractedProfile`: hồ sơ trích xuất từ một CV (chức danh, kinh nghiệm,
  học vấn, cấp bậc, ngoại ngữ, kỹ năng theo nhóm), chỉ đọc. Ứng viên xem qua
  `features/main/cv/view-recruiter-profile` ("Hồ sơ NTD nhìn thấy", hộp thoại tải trễ hai
  cột CV | hồ sơ, API `/api/candidate/matching/cv-profiles/{cv}/`); nút nằm trên thẻ CV
  đang bật và ở thanh bên tài khoản. Mỗi ứng viên chỉ bật một CV cho NTD tìm kiếm
  (`features/main/cv/update-recruiter-visibility`): bật CV khác thì CV cũ tự tắt.
- Trang lưu CV thành công chỉ hiện nhãn "Phù hợp/Rất phù hợp" của đối sánh theo
  luật, không hiện phần trăm: điểm số duy nhất ứng viên thấy là của phân tích AI.

## Xử lý hồ sơ ứng tuyển của nhà tuyển dụng

```text
pages/employer/candidates/ApplicationList
  → widgets/employer/application-workspace (ô trạng thái + bảng wt-table | Kanban theo phạm vi lọc, drawer chi tiết 4 tab, URL state, CSS lazy)
    → features/employer/candidate/application-status-decision (4 quyết định, xác nhận trạng thái cuối, hoàn tác; hook dùng chung cho dòng/thẻ Kanban)
    → features/employer/candidate/view-application-match (ApplicationMatchDetail trong tab Đánh giá AI)
    → entities/messaging/conversation (tab Phỏng vấn: liệt kê lịch; hẹn/đổi lịch mở hội thoại ProCV Connect)
    → features/employer/candidate/download-application-cv (yêu cầu PDF, poll, lưu file)
    → features/employer/candidate/share-application-review (tạo/thu hồi link mời đánh giá)
    → features/employer/candidate/block-candidate (chặn ứng viên từ hồ sơ)
    → features/employer/candidate/save-to-talent-pool (lưu vào kho tiềm năng)
      → entities/application/application, entities/cv/cv
        → shared/lib/{date-time,download-blob}
```

- Trang `pages/employer/candidates` → `features/employer/candidate/manage-talent-pool` (danh sách,
  gợi ý theo tin, mời ứng tuyển). Ứng viên: `pages/main/account/TalentPools` →
  `features/main/application/withdraw-from-talent-pool`.
- Trang `pages/employer/candidates` (`/tuyendung/app/ung-vien-bi-chan`) →
  `features/employer/candidate/manage-candidate-blocks` (liệt kê, gỡ chặn).
- Trang công khai `pages/employer/review/ApplicationReview` (`/tuyendung/danh-gia-ho-so/:token`,
  không layout, không session) → `features/employer/candidate/submit-application-review`.
- Trạng thái: `submitted`/`viewed` do hệ thống đặt; UI chỉ bật nút nằm trong
  `available_decisions` của API, không tự suy luận đồ thị chuyển.
- Ghi chú/điểm nội bộ đi PATCH riêng; quyết định đi `status/` và `status/undo/`.
- Snapshot CV `staleTime: Infinity`: mỗi lần GET bị ghi `CvAccessLog`.
- Sidebar (`app/layouts/EmployerWorkspaceNavigation.jsx`): nhóm "Quản lý CV"
  có mục "CV ứng tuyển" (`/applications` không tham số = hộp CV của mọi tin,
  không có nút Quay lại) kèm số CV chưa xem từ
  `applicationKeys.recruiterUnreadCount()`; mở hồ sơ hoặc ra quyết định phải
  invalidate key này. Các mục còn lại là "Sắp mở" theo lộ trình.
- Bố cục (thiết kế 02/12): 6 ô trạng thái (`summary/`, "Đã kết thúc" = `status=closed`), bảng cùng
  khung `shared/ui/workspace-list` với danh sách tin; bộ lọc Chiến dịch → Tin → Sắp xếp → Tìm kiếm;
  chọn nhiều đổi trạng thái (`bulk-status/`) hoặc xóa hồ sơ đã đóng. Kanban (`?view=kanban`) theo phạm
  vi đang lọc — mọi tin, một chiến dịch hoặc một tin; khi gồm nhiều tin, thẻ ghi tên tin (bấm để lọc tin đó).
  URL không có `?view=` thì dùng kiểu xem chọn lần trước (`localStorage` `procv_employer_applications_view`).
  Kéo thả bằng `@dnd-kit/core`, chỉ cột nằm trong `available_decisions` nhận thả.
  Drawer gắn vào vùng `[data-workspace-main]` của layout nên phủ tới mép sidebar; URL
  `?application=&tab=info|ai|comments|interviews`, Back đóng drawer.
- Style riêng nằm ở `application-workspace.css` và `application-decision.css`
  (lazy theo route) để không tăng CSS khởi tạo.
- Tìm CV (`/tuyendung/app/tim-ung-vien`, nút "Tìm CV" trên header và mục ở nhóm "Quản lý
  CV"): `pages/employer/candidates/CandidateSearch` →
  `features/employer/candidate/search-candidates` → `entities/application/job-fit`
  (`FitScoreChip`, `ExtractedProfile`, `FitBreakdown showEvidence={false}`),
  `entities/job/job` (tin đang tuyển). Feature sở hữu API `/api/employer/candidate-search/`;
  tin làm mốc nằm ở URL (`?job=`). Xem nhanh là Drawer tải trễ (phải từ 768 px, đáy ở màn
  hẹp); chi tiết không tự gọi lại ở nền vì mỗi lần gọi được ghi nhật ký truy cập. Kết quả ẩn
  danh: giao diện không có chỗ nào hiện tên, liên hệ hay tệp CV.
- Mức phù hợp do AI chấm (cờ `ai_application_ranking_enabled`): danh sách lấy
  `ai_match_score/level/status` ngay trong dòng hồ sơ và hiện bằng `FitScoreChip` của
  `entities/application/job-fit` (bảng "CV ứng tuyển" của một tin ở
  `pages/employer/jobs/JobApplicationsWorkspace`, thẻ hồ sơ ở `CandidateGroup`). Bảng
  có lựa chọn sắp xếp "Phù hợp nhất" (`ordering=ai_match`); mặc định vẫn là mới nhất,
  lựa chọn được nhớ ở localStorage `procv_employer_cv_ordering`. Chi tiết "vì sao có
  điểm này" thuộc `features/employer/candidate/view-application-match`:
  `ApplicationMatchButton` (chip bấm được, dùng ở bảng CV của tin và bảng CV của chiến
  dịch) và `ApplicationMatchCard` (khối đầu panel "Xử lý hồ sơ") cùng mở một Drawer tải
  trễ gọi `/ai-match/`, hỏi lại mỗi 5 giây khi đang phân tích. Panel bên phải giữ nguyên
  các mục cũ bên dưới khối đó. Cột giữa có nút chuyển "CV gốc | Hồ sơ trích xuất"
  (`ApplicationExtractedProfile`, API `/extracted-profile/`). Hồ sơ không có điểm luôn kèm
  lý do (đang phân tích, ứng viên không tham gia AI, không đọc được CV); giao diện không
  tự suy điểm.

## Thông báo của ứng viên

```text
widgets/main/header/CandidateUserMenu
  → features/main/account/view-candidate-notifications (chuông, poll số chưa đọc 60s)
    → entities/notification/candidate-notification
      → shared/ui/NotificationListItem (dùng chung với chuông NTD)
```

- Danh sách chỉ tải khi mở popover; server chỉ trả thông báo đã giao và bật
  kênh web.
- Cài đặt nhận thông báo: `features/main/account/configure-email-notifications` (cột Email /
  Trên web, dòng bắt buộc "Luôn bật"); mỗi công tắc lưu riêng, mutation chung
  `scope` nên chạy tuần tự mà không khóa công tắc khác. Lý do bị từ chối bật
  (`PREFERENCE_ISSUES`) nằm ở `entities/notification/candidate-notification-preferences`,
  dùng chung với `features/main/job/manage-job-alerts`.

## Employer job editor và AI generation

```text
pages/employer/jobs/JobForm
  → widgets/employer/job-editor
    → features/employer/job/post-job + features/employer/job/generate-job-post
      → entities/job/job + shared/ui/mascot + shared/api
```

- Page chỉ đọc job id/`campaign`, tải dữ liệu route và compose widget; không poll
  AI hoặc giữ Ant Form instance. Widget sở hữu URL state `mode`/`generation` và
  luôn bảo toàn các query khác khi chuyển mode.
- `widgets/employer/job-editor` sở hữu một controlled form dùng chung cho create
  thủ công, brief AI và dán JD. Widget compose generation với `PostJobForm`;
  form áp whitelist patch đúng một lần theo generation key, giữ nguyên trường
  NTD phải tự nhập và chuyển draft cuối cùng cho `post-job`.
- `features/employer/job/generate-job-post` sở hữu create/status/cancel/feedback, resume sau
  reload và presentation theo phase thật. Feature không import `post-job`;
  composition và mapping suggestion vào form thuộc widget.
- `features/employer/job/post-job` chỉ sở hữu mutation lưu tin và validation form canonical.
  `ai_generation_public_id` là provenance write-only, không biến generation
  thành job và không cho phép tự publish.
- AI không có mặt ở route edit V1. Query `campaign` phải được bảo toàn khi đổi
  `mode=manual|ai_brief|jd_text`; mode không hợp lệ fallback thủ công.
- Mascot dùng `shared/ui/mascot`, phase có nhãn văn bản độc lập với animation,
  và tắt motion theo `prefers-reduced-motion`. Lỗi/cancel luôn giữ đường lui về
  form thủ công; reload phải resume từ public id đã lưu, không tạo lượt mới.

## Danh sách và chi tiết tin của nhà tuyển dụng

```text
pages/employer/jobs/JobList + JobDetail
  → entities/job/job, entities/application/application, entities/account/employer-profile
    → shared/api, shared/ui
```

- Hai page sở hữu UI cục bộ đặt cạnh nhau trong `pages/employer/jobs`
  (`JobListCard`, `JobDetailHeader`, `JobApplicationsWorkspace`, ...); hàm
  trình bày thuần ở `job-list-presentation.js`/`job-detail-presentation.js`.
- Số đếm luôn do backend tính: tab trạng thái đọc `status_counts` của
  `GET /api/employer/jobs/`, chip "Cần xử lý" đọc `attention_counts` (đếm trong
  tab đang mở), badge "N mới" đọc `unviewed_application_count`, chỉ
  số chi tiết đọc `application_summary`. Không suy số liệu từ trang dữ liệu đã
  tải. Mọi aggregate ứng tuyển tính trên lần nộp mới nhất của mỗi ứng viên;
  "chưa phản hồi" là `Application.UNANSWERED_STATUSES`.
- URL là nguồn chuẩn: danh sách giữ `status|q|campaign|attention|ordering|page`
  (xóa bộ lọc giữ `ordering`); chi tiết giữ `active_tab`
  (`apply_cv|viewed_job|job|cv_label`) và `cv_filter` (`unanswered` hoặc một
  status). Tab CV gọi `/api/employer/applications/?job=…&latest=1` có phân
  trang server và chỉ mount khi `canAccessCandidateData`.
- Style riêng của hai route nằm trong `employer-jobs.css` (import từ hai page
  lazy); phần dùng chung với danh sách chiến dịch (tông màu, pill, panel lọc,
  chip, header sắp xếp, ô số liệu, tiền tố `ws-`) ở `shared/ui/workspace-list/workspace-list.css`.
  Dòng danh sách là thẻ cho tới khi chính danh sách rộng 1080px (container query,
  tính cả sidebar). Không thêm utility Tailwind mới vì CSS khởi tạo sát trần budget.

## Quản lý tin tuyển dụng quản trị

```text
app/router + app/layouts
  → pages/admin/jobs/JobModeration + JobModerationDetail
    → widgets/admin/job-management
      → features/admin/job/enforce-job-visibility
        → entities/job/admin-job
          → shared/api, shared/ui
```

- `entities/job/admin-job` sở hữu HTTP contract, query key và metadata trình bày cho
  danh sách, aggregate tổng quan, chi tiết và quyết định kiểm duyệt. Contract
  quản trị tách khỏi `entities/job/job` dùng chung cho ứng viên/nhà tuyển dụng.
- `widgets/admin/job-management` sở hữu URL state `job_*`, bảng sort/phân trang
  phía server, dashboard tổng quan và bề mặt chi tiết đầy đủ. Route danh sách
  giữ `tab=reports` để tương thích hàng đợi báo cáo hiện hành; route chi tiết giữ
  nguồn điều hướng nội bộ để quay lại đúng bộ lọc.
- Tin không qua duyệt trước (ADR-0014), nên không còn feature duyệt/từ chối.
  `features/admin/job/enforce-job-visibility` sở hữu tạm ẩn/khôi phục tin đang tuyển và
  dùng review token của revision đang xem; lỗi `409 job_moderation_stale` bắt
  buộc tải lại, không retry hoặc ghi đè ngầm.
- `policy_hold` phản ánh hạn chế từ tài khoản/chính sách; `moderation_hold` phản
  ánh quyết định tạm ẩn nội dung. Tin có một trong hai hold không được xuất hiện
  ở bất kỳ bề mặt công khai nào, nhưng vẫn hiện trong workspace quản trị.

## Catalogue CV quản trị

```text
pages/admin/CvCatalogue
  → widgets/admin-cv-catalogue
    → entities/cv/cv-template
      → shared/api, shared/ui
```

- Page chỉ compose page header và widget; filter, tab, bảng, editor và mutation
  thuộc widget sở hữu workflow.
- Catalogue CV hiện là contract không phân trang nên widget chỉ search/sort dữ
  liệu đã tải. CSV phía client phải ghi rõ phạm vi tab/dữ liệu đang hiển thị;
  không được gọi đó là xuất toàn bộ dữ liệu hệ thống.
- Dịch vụ thương mại (gói, kho lượt, kích hoạt, job alert trả phí, remarketing
  tin đã lưu, lead tư vấn) đã bị gỡ khỏi cả backend và frontend theo ADR-0015.
  Nhãn tin (chỉ nhãn hệ thống `closing_soon`, `fast_response` từ `presentation.labels`,
  ADR-0030) thuộc `entities/job/job`; mọi thẻ tin cùng một kiểu, không tô màu theo hạng.
- Upload hình nền CV là asset workflow, không phải bulk import. Không hiển thị
  nút nhập dữ liệu cho tới khi có contract dry-run, validate, idempotency,
  permission và audit phía server.

## Job engagement

```text
pages/main job cards + job detail/quick view
  → features/main/job/track-job-engagement
    → entities/job/job, entities/system/consent
      → shared/api

widgets/employer/campaign-workspace/CampaignJobsPanel
  → entities/campaign/campaign
    → shared/api
```

- `features/main/job/track-job-engagement` sở hữu điều kiện viewability 50%/1 giây,
  timer khi tab visible và batch queue impression. Feature chỉ gửi tracking khi
  consent Analytics ở trạng thái `ready`; backend vẫn là nguồn xác thực consent
  và dedupe 24 giờ.
- `entities/job/job` sở hữu HTTP contract impression/view; page và widget chỉ gắn
  boundary/hook vào bề mặt job card hoặc nội dung chi tiết thực sự hiển thị.
- Báo cáo chiến dịch đọc API performance theo kỳ từ `entities/campaign/campaign`; không
  tự suy ra tỷ lệ từ lifetime counter ở frontend.

## So sánh việc làm

```text
app/layouts/MainLayout + pages/main/jobs/JobComparison
  → features/main/job/compare-jobs
    → entities/job/job, entities/system/consent
      → shared
```

- `features/main/job/compare-jobs` sở hữu selection có thứ tự, giới hạn ba tin, persistence
  theo consent Sở thích, URL helpers, nút thêm/bỏ, dock/drawer và workspace đối
  chiếu. Feature không import `saved-jobs` và không ghi nhận impression/view khi
  chỉ tải trang so sánh.
- Route public `/so-sanh-viec-lam` dùng query `job` lặp lại làm nguồn chuẩn để
  reload/chia sẻ. Page chỉ cấu hình metadata `noindex, nofollow` và compose public
  workspace; detail data tiếp tục do `entities/job/job` sở hữu và được tải độc lập tối
  đa ba query.
- Khi chưa đồng ý hoặc rút consent Sở thích, selection tiếp tục hoạt động trong
  memory và key `procv_job_comparison_v1` phải được xóa. UI chỉ làm nổi điểm khác
  nhau bằng tone trung tính, không chấm điểm hay tuyên bố việc làm tốt nhất.

## Tài khoản và cá nhân hóa ứng viên

```text
app/router
  → pages/main/account/EmailNotificationSettings|JobAlertSettings|ChangePassword|MatchingJobs
    + pages/main/jobs/JobList|SavedJobs + pages/main/home/Home
    → features/main/account/configure-email-notifications, manage-job-alerts,
      change-password, saved-jobs
      → entities/job/candidate-job-alert, candidate-notification-preferences,
        job, location, session
        → shared/api

pages/main/account/MatchingJobs + pages/main/home/Home
  → widgets/main/candidate-job-recommendations
    → features/main/job/hide-job-recommendation, saved-jobs, track-job-engagement
      → entities/job/job, session
        → shared/api

widgets/main/header/CandidateUserMenu
  → entities/account/account
```

- `entities/account/account` là nguồn duy nhất cho nhóm/item/route tài khoản.
  `CandidateUserMenu` và `AccountSidebar` chỉ render config này; dropdown desktop
  dùng single-open accordion, giới hạn theo viewport và để vùng item cuộn riêng.
- `entities/notification/candidate-notification-preferences` sở hữu GET/PATCH preference email.
  Feature email điều phối optimistic auto-save/rollback; page chỉ compose header
  và feature. Email bảo mật luôn bật không thuộc DTO preference.
- `entities/job/candidate-job-alert` sở hữu HTTP contract CRUD và query key cho tối
  đa năm bộ tiêu chí. `features/main/job/manage-job-alerts` sở hữu list/modal, cache
  optimistic, giới hạn, xác thực email và các error code nghiệp vụ; account page
  chỉ compose feature. Modal tạo được public API của cùng feature để `JobList`
  mở tại chỗ sau login mà không điều hướng sang account.
- Taxonomy ba cấp và picker multi-select thuộc `entities/job/job` vì được dùng chung
  bởi bộ lọc công khai và job alert. Selection lưu danh sách node rút gọn;
  `category_ids` được OR, còn backend mở rộng node cha xuống các cấp con. CTA từ
  danh sách việc làm chỉ prefill tiêu chí biểu diễn chính xác, giữ toàn bộ `cat`
  multi-select và không suy diễn range tùy chỉnh thành salary bucket.
- Job alert chỉ gửi qua email đăng nhập đã xác thực. Công tắc
  `configured_job_alerts` và `suitable_job_recommendations` dùng chung query
  cache preference với trang email; optimistic PATCH phải rollback khi lỗi.
  Suitable recommendation vẫn phụ thuộc consent/job preferences ở workflow
  hiện hữu, không xin consent trong UI job alert.
- `features/common/account/change-password` dùng chung hai portal và không chứa redirect/copy
  riêng của employer. Page portal truyền `successRedirect` khi cần; candidate
  giữ nguyên route và có thể hiển thị email read-only.
- Tài khoản OAuth chưa có mật khẩu phải xác thực lại với provider trước khi đặt
  mật khẩu lần đầu. Feature đọc `GET /api/auth/password/` để cảnh báo và khoá
  nút lưu **trước** khi người dùng điền form; 403 `reauth_required` chỉ là
  fallback khi phiên hết hạn giữa chừng. URL OAuth và đường quay lại thuộc về
  page (prop `onReauth`) vì feature không import feature khác — `features/common/account/auth`
  sở hữu `startOAuthReauth`, dùng lại full-page redirect của luồng đăng nhập.
- `entities/job/job` sở hữu contract/keys của feed recommendation. Trang matching
  và lane đề xuất trong danh sách công khai. `widgets/main/candidate-job-recommendations`
  compose feed cho trang tài khoản và section trang chủ; chỉ hiển thị lý do mạnh
  do backend trả, không hiển thị điểm hoặc tự tuyên bố dùng CV/search activity.
  `features/main/job/hide-job-recommendation` sở hữu thao tác ẩn/hoàn tác và invalidation;
  lưu job và impression tiếp tục đi qua feature tương ứng.
- `features/main/job/saved-jobs` sở hữu GET/POST/DELETE danh sách lưu, cache optimistic
  và feed `/recommendations/by-saved/`. `pages/main/jobs/SavedJobs` chỉ compose
  danh sách, empty/error state và metadata strategy server trả; không tự chọn
  category hay tính similarity. Feed vẫn hiển thị fallback tin mới khi chưa có
  lịch sử lưu, nhưng UI không gọi fallback là kết quả cá nhân hóa.
- Protected route tài khoản giữ `AuthGuard → RoleGuard(candidate)`. URL, consent,
  token/storage key và payload hiện hành không được đổi từ page/widget.

## Chiến dịch tuyển dụng

```text
pages/employer/campaigns/CampaignList|CampaignDetail
  → widgets/employer/campaign-workspace
    → features/employer/campaign/manage-campaigns
      → entities/campaign/campaign, entities/application/application, entities/job/job
        → shared/api
pages/employer/campaigns/CampaignSetup
  → widgets/employer/campaign-setup-wizard
    → features/employer/campaign/manage-campaigns (CampaignInfoForm), features/employer/campaign/launch-campaign
      → entities/campaign/campaign, entities/job/job
```

- `entities/campaign/campaign` sở hữu HTTP contract, query key, tên và trạng thái.
  `entities/application/application` sở hữu list/export hồ sơ phía server;
  `entities/job/job` sở hữu contract tin tuyển dụng.
- `features/employer/campaign/manage-campaigns` sở hữu form thông tin đợt tuyển (`CampaignInfoForm`,
  tạo khi chưa có `public_id`, sửa khi đã có) và `CampaignLifecycleActions`
  ("Mở lại" là nút chính khi tạm dừng; dừng, hoàn tất, hủy, hủy lịch nằm trong
  menu "Thao tác khác"). Không còn modal tạo/đổi tên riêng; tạo mới đi qua
  `/campaigns/new`.
  - Xác nhận dừng luôn tải `pause-impact`, yêu cầu mã chiến dịch khớp hoàn toàn
    và không tự đổi trạng thái tin.
  - Hoàn tất/hủy báo trước rằng tin đang tuyển sẽ bị đóng.
- `features/employer/campaign/launch-campaign` sở hữu bước chọn tin (đăng tin nháp / gắn tin đang
  hiển thị) và bước xem lại & kích hoạt (checklist từ `GET /launch/`, cam kết,
  kích hoạt ngay hoặc lên lịch).
- `widgets/employer/campaign-setup-wizard` ghép ba bước Thông tin → Tin → Kích hoạt, với thanh lộ trình hiện trạng thái suy ra từ dữ liệu (`setupStepStates` của `features/employer/campaign/launch-campaign`);
  `?step=goal|jobs|launch` là contract URL. Form đăng tin mở từ wizard với
  `?campaign=…&return=setup`; lưu nháp xong thì quay lại `?step=jobs`.
- `features/employer/campaign/manage-campaign-channels` sở hữu kênh phân phối (`CampaignChannelBoard`:
  danh sách kênh + `ChannelDetail` với các mục Nội dung bài, Đăng Fanpage, Link &
  QR, Chi phí; `SocialPostPreview` dựng bản xem trước dạng bài mạng xã hội,
  `FacebookPostComposer` là ngăn soạn bài Fanpage) và
  `ChannelReport` (so sánh theo nguồn). Dùng ở tab "Kênh & nguồn" và bước
  "Kênh phân phối" của wizard.
- `features/employer/account/connect-social-account` (`SocialConnectionsPanel`, trang
  `/account/settings/integrations`) bắt đầu OAuth Facebook, đọc
  `?fb_select=`/`?fb_error=` khi quay về và cho chọn Fanpage.
  `features/employer/campaign/manage-campaign-channels` có `ChannelFacebookPosts` (hẹn đăng, hẹn
  lại, hủy) cho kênh `facebook_page`; hai feature chỉ chia sẻ HTTP contract qua
  `entities/campaign/campaign`.
- `features/employer/campaign/export-campaign-report` (`CampaignReportExport`) tải báo cáo
  Excel/PDF qua API có xác thực rồi lưu bằng `triggerBlobDownload`. Tab "Sức
  khỏe" (`CampaignHealthPanel`, `?active_tab=health`) của
  `widgets/employer/campaign-workspace` đọc `GET /health/`; liên kết trong
  thông báo `campaign_health_alert` trỏ tới tab này.
- `features/main/job/track-campaign-ref` (`CampaignRefCapture`, gắn ở `MainLayout`) đọc
  `?ref=` rồi xóa khỏi URL; lưu qua `entities/campaign/campaign` (`storeCampaignRef`,
  `readCampaignRef`) theo consent Analytics. `features/main/application/apply-for-job` gửi
  `campaign_ref` khi nộp.
- Trang tuyển dụng công khai `pages/main/jobs/CampaignLanding` (route
  `/tuyen-dung/:slug`) dùng lại `JobCard`; CSS `campaign-landing.css` (tiền tố
  `cpg-`).
- Trang danh sách: dải trạng thái có số đếm (`status_counts` của API), chip "Cần
  xử lý" (`scope=needs_review|expired_jobs`, số từ `attention_counts`), mặc định
  `ordering=status`, mỗi dòng một nút việc tiếp theo và tiến độ tuyển
  (`accepted_count`/`headcount`); dòng `CampaignListRow` dùng khung
  `shared/ui/workspace-list/workspace-list.css` chung với danh sách tin, lưới riêng trong
  `campaign-list.css` (lazy).
- `widgets/employer/campaign-workspace` sở hữu header và bốn tab dữ liệu thật:
  Tổng quan, CV ứng tuyển, Tin tuyển dụng và Lịch sử hoạt động. Page chi tiết
  chỉ đọc route param rồi compose widget; query `active_tab` là contract URL,
  còn `tab=applications|jobs` chỉ là mapping tương thích.
- Không thêm KPI/tab credit, kết nối CV, nhãn, dịch vụ hoặc danh tính người xem
  khi chưa có domain backend. Lượt xem tin chỉ được dùng dưới dạng thống kê
  engagement ẩn danh.

## Workspace "Trang công ty" của nhà tuyển dụng

```text
app/router (employerAppPath('/trang-cong-ty'), trong DashboardLayout)
  → pages/employer/company/CompanyPage
    → widgets/employer/company-page
      → features/employer/company/customize-company-page, edit-company-page-content,
        manage-company-page-editors
        → entities/company/employer-company-page, entities/company/company,
          entities/account/employer-profile, entities/job/job, entities/system/location
          → shared/api, shared/config/portals, shared/ui/rich-text/RichTextEditor
```

- Route nằm cùng nhóm `AuthGuard → RoleGuard(employer) → EmployerOnboardingGuard
  → DashboardLayout` với các trang workspace khác và **không** nằm sau
  `JobWorkspaceGuard`: người chưa đủ điều kiện vẫn vào xem được, backend trả
  `permissions` và `blockers` để workspace hiển thị ở chế độ chỉ đọc.
- `entities/company/employer-company-page` sở hữu HTTP contract
  `/api/employer/company/page/` (workspace, `layout/`, `pinnable-jobs/`,
  `editors/`) và query key dưới gốc `['employer', 'company', 'page']`. Frontend
  không tự suy ra quyền: `can_edit_layout`, `can_manage_editors` và `blockers`
  đến từ payload, registry khối và bảng màu cũng vậy.
- `entities/company/company` sở hữu `applyCompanyLayout(content, layout, registry)`
  (hàm thuần: xếp lại khối cột chính, bỏ khối ẩn trừ khối `always_on`, đổi
  `theme.accent`, gắn tin ghim vào khối việc làm) và `CompanyLayoutPreview`,
  export lazy thứ hai của barrel. Hàm thuần chỉ được import qua component lazy
  đó để không rơi vào bundle khởi tạo. Breakpoint của bộ hiển thị tính theo
  viewport, nên biến thể `narrow` (class `company-profile-embedded--narrow`
  trong `company-profile.css`) dựng lại bố cục một cột cho khung xem trước hẹp.
- `features/employer/company/customize-company-page` sở hữu bản nháp bố cục
  (`useCompanyLayoutDraft`) và tab "Bố cục" (`CompanyLayoutControls`: thứ tự và
  ẩn/hiện khối, màu nhấn, tin ghim). Bản nháp có cùng hình dạng với
  `page.layout`; lưu chỉ gửi trường đã đổi kèm `lock_version` của bản mà nháp
  xuất phát. `409 COMPANY_PAGE_LAYOUT_STALE` thay nháp bằng bố cục server trả về
  và báo một dòng; `403` bỏ nháp, hiện thông điệp của server và tải lại quyền.
  Sắp xếp luôn có hai đường: kéo thả (dnd-kit) và nút lên/xuống cho bàn phím.
- `features/employer/company/manage-company-page-editors` sở hữu roster thành viên và hai hành
  động cấp/thu hồi quyền biên tập; chỉ được render khi `can_manage_editors`.
- `features/employer/company/edit-company-page-content` sở hữu tab "Nội dung" (nội dung qua
  kiểm duyệt) và thước đo độ hoàn thiện. Mỗi nhóm (Đầu trang, Giới thiệu, Phúc
  lợi, Văn hoá, Thư viện ảnh, Video, Mạng xã hội, Văn phòng) là một form riêng,
  khởi tạo từ `content_form.pending ?? published` theo từng khoá và chỉ gửi các
  khoá đã đổi của chính nó qua `POST .../page/content/`; server gộp vào yêu
  cầu cập nhật đang mở của người gửi (dùng chung với thay đổi pháp lý). Ảnh đi
  hai bước: POST kèm cờ `logo_pending`/`cover_pending`/`gallery_pending` để lấy
  `content_form.request.public_id`, rồi tải ảnh qua endpoint media của
  `entities/account/employer-profile` với `update_request` đó và đọc lại workspace.
  `409 COMPANY_UPDATE_IN_REVIEW`/`403` tải lại workspace; `400` gắn lỗi vào
  trường theo đường dẫn lồng. Yêu cầu `in_review` (hoặc `editable: false`)
  khoá mọi form. Rút yêu cầu dùng endpoint lifecycle hiện có. Tab là export
  lazy của barrel (`content-editor-loader.js`), nên form antd, danh mục phúc
  lợi/tỉnh thành và `RichTextEditor` chỉ tải khi mở tab; thước đo là export
  tĩnh nhẹ. Frontend không tự tính độ hoàn thiện mà hiển thị `completeness`.
- `entities/company/company` sở hữu thêm `applyPendingCompanyContent(content,
  contentForm, { registry, benefits })` (phủ bản chờ duyệt lên DTO cho công tắc
  "Xem bản đang chờ duyệt"; chỉ import qua `CompanyLayoutPreview`) và
  `parseCompanyVideoUrl` (nhận diện YouTube/Vimeo, export tĩnh vì rất nhỏ).
  Bộ hiển thị hỗ trợ `identity.headline`, khối `benefits` (thẻ phúc lợi rồi
  rich text; `rich_text` cũ vẫn chạy), `video` (mặt tiền nhấp-để-tải, chỉ nhúng
  khi `embed_url` đúng URL chuẩn của `provider` + `video_id`), `social_links`
  (chỉ http(s), tab mới, `nofollow`) và văn phòng có tỉnh thành/trụ sở chính.
- Màn đối chiếu yêu cầu cập nhật của quản trị
  (`features/admin/company/review-employer-verification`) đọc nhãn từ
  `model/company-update-fields.js`; danh sách `benefits`/`offices` hiển thị từ
  `previews` (đề xuất) và `current_values` (hiện tại) vì `changes` chỉ có mã.
- `widgets/employer/company-page` giữ query workspace, gọi
  `useCompanyLayoutDraft` một lần rồi chia bản nháp cho tab "Bố cục" và bản xem
  trước (ba feature không import nhau). Tab khai báo trong mảng
  `WORKSPACE_TABS` (`visible(page)`, `render({ page, controller, focusCard })`);
  tab mới thêm bằng một phần tử. Từ `xl` của antd (1200px) bản xem trước đứng
  cạnh điều khiển, hẹp hơn thì mở trong Drawer. Chế độ "Máy tính" dựng khung ảo
  1120px rồi thu nhỏ bằng `zoom`; dưới `lg` khung luôn ở bố cục di động.
- Style mới nằm trong stylesheet của từng slice lazy
  (`customize-company-page.css`, `company-page-editors.css`,
  `edit-company-page-content.css`, `company-completeness.css`,
  `employer-company-page.css`), không thêm utility Tailwind mới.
- Trang công khai: `widgets/main/public-company-profile` gắn nhãn "Nổi bật" cho tin
  có `public_id` thuộc `pinned_job_public_ids` của khối việc làm; thứ tự do
  `GET /api/public/jobs/?company=` quyết định, frontend không tự xếp lại.

## ProCV Connect (nhắn tin NTD ↔ ứng viên, ADR-0032)

```text
pages/main/connect/ConnectPage (/procv-connect[/:id], layout gọn riêng)
pages/employer/connect/ConnectPage (/tuyendung/app/procv-connect[/:id], trong workspace)
  → widgets/common/connect-inbox (3 cột responsive, slot theo cổng, connect.css lazy)
    → features/common/messaging/browse-conversations (danh sách, tìm, cuộn tải thêm)
    → features/common/messaging/chat-conversation (luồng tin, khung soạn, emoji lazy,
      đánh dấu đã đọc, đồng bộ sự kiện chat.* + bù seq)
  → features/main/messaging/{share-cv, respond-interview, browse-applied-jobs}
  → features/employer/messaging/{share-job, manage-interview, export-shared-cv}
    → entities/messaging/conversation (API, query key, gộp tin theo seq/client_id,
      gửi lạc quan, badge chưa đọc + toast, mở hội thoại)
```

- Lối vào (header ứng viên, Việc làm đã ứng tuyển, lời mời kết nối, panel hồ sơ NTD,
  Tìm CV, sidebar NTD) chỉ dùng entity (`useStartConversation`,
  `useConnectUnreadCount`) và ẩn khi `connect_enabled` tắt.
- Toast/chuông tin mới chỉ phát từ `useConnectUnreadCount`; hội thoại đang mở và
  đang hiển thị (`setActiveConversation`) không kêu.
- Phần riêng cổng (gửi CV/tin, lịch hẹn, xuất PDF CV) vào widget qua slot
  `attachItems`, `renderContext`, `renderCvActions`, `renderInterviewActions`.
- Style của cả cụm nằm trong một tệp `widgets/common/connect-inbox/ui/connect.css`
  (lazy theo trang); feature con chỉ dùng class `pc-*`, không thêm utility Tailwind.

## Auth và onboarding nhà tuyển dụng

```text
app/router + EmployerAuthLayout|EmployerSetupLayout|EmployerWorkspaceLayout
  + EmployerOnboardingGuard
  → pages/employer/auth/Login|Register|Onboarding|EmployerVerify|Dashboard
    + pages/employer/account/PhoneVerify|PasswordLogin|CompanySettings
      |BusinessLicense|PersonalDataProtection
    → widgets/employer/onboarding, employer-verification, employer-dashboard, employer-account-settings,
      employer-notification-center
      → features/common/account/auth, complete-employer-registration,
        verify-employer-account,
        change-password, manage-employer-company
          → entities/account/session, employer-profile, employer-dashboard,
            employer-notification, job, location
            → shared/api, shared/config/portals
```

- `features/common/account/auth` sở hữu account action dùng chung và contract xác thực theo portal.
  Access token chỉ tồn tại trong memory của tab; refresh token nằm trong cookie
  `HttpOnly` tách theo portal và không được đọc/ghi bởi JavaScript. Các phiên
  portal không ghi đè nhau khi chuyển URL; logout chủ động đổi marker dùng chung
  để xóa toàn bộ phiên trên các tab/subdomain mà không chia sẻ token;
  employer registration vẫn gọi endpoint riêng vì payload tạo recruiter và
  consent riêng, nhưng không tự tạo/liên kết company và không mở rộng contract
  candidate hiện có.
- `features/employer/account/complete-employer-registration` sở hữu các field profile/consent tái
  sử dụng giữa đăng ký email và bổ sung hồ sơ sau OAuth. Hai workflow chỉ được
  compose ở page/widget, không import feature lẫn nhau.
- `entities/account/employer-profile` sở hữu HTTP contract recruiter,
  tìm/tạo/liên kết công ty, giấy tờ xác minh và canonical readiness. Readiness
  chỉ hợp lệ khi đủ năm field `job_workspace_ready`, `verification_approved`,
  `candidate_data_access`, `dpa_status`, `blockers`; payload canonical partial,
  sai kiểu hoặc tự mâu thuẫn phải fail closed. Chỉ khi cả năm field đều vắng
  mới được fallback workspace legacy; candidate-data không fallback legacy.
  `widgets/employer/onboarding` chỉ hoàn thiện hồ sơ Google. Email/phone/DPA
  là workflow bảo mật riêng, không còn bị gộp thành checklist onboarding.
- `entities/dashboard/employer-dashboard` sở hữu read-model tổng hợp từ backend
  `apps.dashboard`; widget dashboard không tải toàn bộ danh sách job/application
  rồi tự cộng số liệu. `features/employer/account/verify-employer-account` sở hữu OTP điện thoại,
  upload giấy đăng ký doanh nghiệp và hai bước DLCN; `change-password` và
  `manage-employer-company` sở hữu các account action tương ứng. Page verify và
  các page account chỉ compose.
- `EmployerWorkspaceLayout` là shell riêng của vùng quản trị employer, sở hữu
  dải cảnh báo tuân thủ, topbar, sidebar hồ sơ/menu và header tên route. Widget
  dashboard chỉ sở hữu nội dung bảng tin bên trong shell. Menu/action chưa có
  workflow thật phải ở trạng thái disabled rõ ràng, không đăng ký route hoặc
  toast thành công giả.
- `entities/notification/employer-notification` sở hữu API/query key và presentation model
  cho notification/activity. `widgets/employer/notification-center` sở hữu
  bell badge/popover, trang thông báo và lịch sử hoạt động; page
  `/notifications|/activities` chỉ compose widget. Layout được phép compose
  bell qua public index của widget nhưng không gọi API notification trực tiếp.
  Hai trang dùng chung `EventFeed` (tab nhóm `category`, gom theo ngày, dòng sự
  kiện, "Xem thêm") và hook `use-event-feed` (bộ lọc trong URL + `useInfiniteQuery`):
  thông báo lọc `category|unread`, tab đếm `unread_counts`; lịch sử lọc
  `category|days`, tab đếm `category_counts`, mỗi dòng mở `action_path` của
  thông báo cùng sự kiện. Nhóm và khoảng thời gian ở `model/event-filters.js`
  của widget (chỉ trang lazy dùng) để không nặng thêm bundle khởi tạo của chuông.
  Giao diện tiết chế: nền slate, một màu nhấn emerald cho trạng thái chọn/chưa
  đọc; chỉ sự kiện cảnh báo/lỗi có chấm màu trên icon. Từ 1024px hai cột
  (`FeedLayout`): thanh bên gồm `FeedSummary` (số lớn, biểu đồ 14 ngày từ
  `daily_counts` ở trang lịch sử) và `CategoryNav`; cột phải là `FeedToolbar` +
  danh sách theo ngày. Hẹp hơn thì thanh bên xếp trên, nhóm cuộn ngang.
  Trang thông báo còn có nhóm "Hệ thống": thông báo admin phát hành cho bề mặt
  `employer_workspace` (đọc `GET /api/shared/site/announcements/inbox/` qua
  `entities/content/announcement`), thông báo đang hiển thị ghim ở đầu chế độ
  "Tất cả"; dải trên cùng workspace vẫn do `widgets/common/announcement-strip` lo.
- Icon hai lớp hiện đại: `shared/ui/icons/DuotoneIcon` chứa sẵn dữ liệu path của
  các icon Phosphor *duotone* (MIT) đang dùng, không thêm thư viện npm. Cần icon
  mới thì lấy SVG `assets/duotone/<tên>-duotone.svg` từ repo `phosphor-icons/core`
  và thêm cặp `[lớp tô, nét]` vào `ICONS` (tên camelCase).
- Protected employer route giữ thứ tự `AuthGuard → RoleGuard`; dashboard thêm
  `EmployerOnboardingGuard`. State server lần lượt là `registration →
  email_verification → complete`; UI redirect không thay thế
  guard và backend permission. Sau onboarding, `JobWorkspaceGuard` bảo vệ
  jobs/campaigns và `CandidateDataGuard` bảo vệ applications. Khi readiness tải
  thành công nhưng capability bị từ chối, route guard điều hướng về
  `employer-verify`; khi readiness đang tải hoặc lỗi, guard giữ fail-closed và
  chỉ hiện loading/retry. Redirect không thay thế backend permission.
- Consumer candidate-data phải dùng `useEmployerReadiness`, tắt query nhạy cảm
  bằng `enabled=false` khi checking/error/denied và đồng thời không render dữ
  liệu đã cache. Aggregate không chứa danh tính được phép giữ; tên, avatar,
  email, CV/link download, preview và activity/deep-link ứng viên phải bị bỏ.
  Blocker chỉ điều hướng qua machine-action allowlist phía frontend, không dùng
  URL do backend gửi hoặc parse message để quyết định quyền.
- `/employer-verify` chỉ là checklist bảo mật sau khi xác thực email, không
  tạo thêm state onboarding bắt buộc. Checklist không lặp lại email đã xác thực;
  các action mở route account nội bộ và tin đầu tiên chỉ bật sau khi đủ năm điều
  kiện trước đó.
- `EmployerWorkspaceLayout` chiếm đúng `100dvh`; chỉ vùng `Content` cuộn. Mục
  menu chưa có workflow phải disabled trong workspace, không điều hướng sang
  landing page marketing.
- Login/register/recovery employer dùng `EmployerAuthLayout` và route helper
  `employerAppPath`; không hardcode host, token key hoặc điều hướng sang cổng
  candidate.

## Dải thông báo đa cổng

```text
app/layouts
  → widgets/common/announcement-strip
    → entities/content/announcement + entities/account/session|employer-profile|consent
      → shared/api, shared/ui

pages/admin/announcements/Announcements
  → widgets/admin/announcement-management
    → features/admin/content/manage-announcement
      → entities/content/announcement
        → shared/api, shared/ui
```

- `entities/content/announcement` sở hữu HTTP contract active/state/event/admin-metrics,
  query keys, locale fallback và presentation enum. Entity không biết layout
  hoặc system reminder.
- `widgets/common/announcement-strip` sở hữu composition giữa feed từ backend với
  email verification, compliance employer và job-preference reminder; pure
  priority resolver nằm trong widget vì đây là logic ghép nhiều domain. Widget
  cũng sở hữu batch impression/click/dismiss best-effort và local state guest;
  signed cookie phía server vẫn là nguồn consent analytics chuẩn. Runtime feed
  chỉ nhận remote item khi backend trả `remote_enabled=true`; health hook chỉ
  gửi enum PII-free và error boundary trong cùng widget trả banner legacy, nên
  app/layout không sở hữu recovery logic domain.
- `features/admin/content/manage-announcement` chỉ sở hữu mutation create/revision/publish/
  pause/resume/archive/duplicate. Feature không import feature khác.
- `widgets/admin/announcement-management` sở hữu bảng, editor, preview,
  conflict simulator và dashboard metrics 7/30/90 ngày lấy aggregate phía
  server. Page admin chỉ compose widget; route/lazy registry vẫn thuộc `app`.
- Workspace `/quan-tri/thong-bao` dùng URL làm nguồn chuẩn cho filter,
  ordering và page. Mọi cột dữ liệu sort phía server; action column là ngoại
  lệ. Quyền route là `announcement.view`; `manage` và `publish` chỉ điều khiển
  mutation tương ứng, backend vẫn fail-closed khi gọi API trực tiếp.
- Editor giữ form qua năm bước nhưng chỉ submit DTO thật; sửa live tạo immutable
  revision mới. Detail read-model trả revision và audit history chỉ đọc. Lỗi
  `409 announcement_revision_stale` buộc tải lại token hiện hành, không retry
  hoặc ghi đè ngầm.
- Catalog CTA/prefix là metadata trình bày riêng của editor và nằm tại
  `widgets/admin/announcement-management/model/route-catalog.js`; không import
  ngược router từ `app`. Route có thể dùng cho thông báo được đăng ký một lần
  với label, surface và access `public|authenticated`; test catalog giữ URL/
  prefix an toàn. Catalog chỉ sinh lựa chọn cho revision mới, không tự viết lại
  URL của revision đã publish.
- Bốn surface canonical là `candidate`, `employer_marketing`,
  `employer_workspace`, `admin_workspace`. Layout truyền surface và path; không
  hardcode role hoặc tự lọc quyền admin ở component.
- Strip phải fail-safe: lỗi remote feed không được làm mất cảnh báo hệ thống,
  header hoặc main content. Chiều cao được đo và công bố bằng CSS custom
  property; không thêm hằng số viewport theo từng layout.
- Motion thuộc widget: một item `slide|fade` lặp theo `display_seconds`, nhiều
  item chuyển queue theo cùng contract; hover/focus/tab ẩn phải pause,
  `prefers-reduced-motion` và `static` phải tắt animation mà không thay DOM.
- Dismiss/snooze chỉ loại active item và phải chuẩn hóa lại queue index trước
  render kế tiếp. Strip chỉ unmount khi queue rỗng; focus-pause không được để
  item kế tiếp ở opacity 0 trong một rail còn nền.
- Mọi import liên-slice đi qua public `index.js`; các adapter hệ thống chỉ được
  compose trong widget, không chuyển session/profile logic xuống `shared`.

