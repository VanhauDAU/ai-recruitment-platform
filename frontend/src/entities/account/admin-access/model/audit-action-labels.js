import { m } from '@/shared/config/i18n'

/**
 * Nhãn tiếng Việt cho `action` của AdminAccessAuditLog.
 *
 * Danh sách này CÓ THỂ thiếu so với backend (action mới được thêm mà chưa cập
 * nhật ở đây) nên `auditActionLabel` luôn fallback về mã gốc thay vì để trống —
 * nhật ký không được biến mất chỉ vì thiếu bản dịch.
 */
export const AUDIT_ACTION_LABELS = {
  // Trung tâm bảo mật (ADR-0037) và các thao tác hay gặp.
  site_setting_update: m.admin_audit_site_setting_update(),
  audit_log_export: m.admin_audit_audit_log_export(),
  reveal_account_sensitive_profile: m.admin_audit_reveal_account_sensitive_profile(),
  security_alert_acknowledge: m.admin_audit_security_alert_acknowledge(),
  security_alert_resolve: m.admin_audit_security_alert_resolve(),
  security_alert_false_positive: m.admin_audit_security_alert_false_positive(),
  security_alert_reopen: m.admin_audit_security_alert_reopen(),
  security_alert_escalate: m.admin_audit_security_alert_escalate(),
  security_ip_rule_create: m.admin_audit_security_ip_rule_create(),
  security_ip_rule_delete: m.admin_audit_security_ip_rule_delete(),
  revoke_sessions_bulk: m.admin_audit_revoke_sessions_bulk(),
  revoke_portal_sessions: m.admin_audit_revoke_portal_sessions(),
  self_mfa_backup_codes: m.admin_audit_self_mfa_backup_codes(),
  privacy_request_completed: m.admin_audit_privacy_request_completed(),
  privacy_request_rejected: m.admin_audit_privacy_request_rejected(),
  decide_employer_verification: m.admin_audit_decide_employer_verification(),
  suspend_account: m.admin_audit_suspend_account(),

  // Thao tác bảo mật do chính tài khoản thực hiện (tiền tố `self_`).
  self_password_change: 'Đổi mật khẩu',
  self_profile_update: 'Cập nhật hồ sơ',
  self_session_revoke: 'Đăng xuất một thiết bị',
  self_session_revoke_others: 'Đăng xuất các thiết bị khác',

  // Hành động đã gỡ — ADR-0016. Giữ nhãn để nhật ký cũ vẫn đọc được.
  self_mfa_enable: m.admin_audit_self_mfa_enable(),
  self_mfa_disable: 'Tắt xác thực hai yếu tố',
  self_backup_codes_regenerate: 'Tạo lại mã dự phòng',
  reset_account_mfa: m.admin_audit_reset_account_mfa(),
  bootstrap_mfa: 'Khởi tạo MFA qua CLI',

  // Thao tác phân quyền (RBAC).
  assign_membership: 'Gán chức danh',
  revoke_membership: 'Thu hồi chức danh',
  set_primary_membership: 'Đặt phòng ban chính',
  create_department: 'Tạo phòng ban',
  update_department: 'Sửa phòng ban',
  set_department_active: 'Đổi trạng thái phòng ban',
  restore_system_department: 'Khôi phục phòng ban mặc định',
  create_role: 'Tạo chức danh',
  update_role: 'Sửa chức danh',
  set_role_active: 'Đổi trạng thái chức danh',
  set_role_permissions: 'Cập nhật quyền của chức danh',
  restore_system_role: 'Khôi phục chức danh mặc định',
  sync_permission_catalog: 'Đồng bộ danh mục quyền',

  // Trung tâm FAQ & hướng dẫn.
  knowledge_category_create: 'Tạo chuyên mục trợ giúp',
  knowledge_category_update: 'Cập nhật chuyên mục trợ giúp',
  knowledge_category_reorder: 'Sắp xếp chuyên mục trợ giúp',
  knowledge_category_activate: 'Hiển thị chuyên mục trợ giúp',
  knowledge_category_deactivate: 'Ẩn chuyên mục trợ giúp',
  knowledge_article_create: 'Tạo bài viết trợ giúp',
  knowledge_article_update: 'Cập nhật bài viết trợ giúp',
  knowledge_article_reorder: 'Sắp xếp bài viết trợ giúp',
  knowledge_revision_create: 'Tạo bản nháp trợ giúp',
  knowledge_revision_update: 'Sửa bản nháp trợ giúp',
  knowledge_revision_discard: 'Hủy bản nháp trợ giúp',
  // Mã của bước duyệt đã gỡ (ADR-0024), giữ để đọc nhật ký cũ.
  knowledge_revision_in_review: 'Gửi duyệt revision trợ giúp',
  knowledge_revision_approved: 'Duyệt revision trợ giúp',
  knowledge_revision_rejected: 'Từ chối revision trợ giúp',
  knowledge_article_publish: 'Xuất bản bài viết trợ giúp',
  knowledge_article_archive: 'Lưu trữ bài viết trợ giúp',
  knowledge_article_restore: 'Khôi phục bài viết trợ giúp',

  // Quản lý tài khoản và cấp phát Admin.
  create_admin_invitation: 'Mời tài khoản Admin',
  update_admin_invitation: 'Đổi chức danh lời mời',
  resend_admin_invitation: 'Gửi lại lời mời Admin',
  revoke_admin_invitation: 'Thu hồi lời mời Admin',
  accept_admin_invitation: 'Chấp nhận lời mời Admin',
  create_provisioning_scope: 'Tạo quy tắc mời Admin',
  set_provisioning_scope_active: 'Đổi trạng thái quy tắc mời Admin',
  update_account_profile: 'Cập nhật hồ sơ tài khoản',
  change_account_status: 'Đổi trạng thái tài khoản (legacy)',
  temporarily_suspend_account: 'Tạm khóa tài khoản',
  ban_account: 'Cấm tài khoản',
  begin_account_reactivation: 'Bắt đầu khôi phục tài khoản bị cấm',
  reactivate_account: 'Mở lại tài khoản',
  release_account_resource_hold: 'Gỡ policy hold tài nguyên',
  change_account_email: 'Khôi phục email đăng nhập',
  revoke_account_sessions: 'Thu hồi phiên tài khoản',
  send_account_password_reset: 'Gửi đặt lại mật khẩu',
  resend_account_verification: 'Gửi lại xác minh email',

  // Trang công ty công khai và báo cáo công ty.
  apply_company_page_hold: 'Tạm ẩn trang công ty',
  release_company_page_hold: 'Khôi phục trang công ty',
  review_company_content_changes: 'Đánh dấu đã xem nội dung trang công ty',
  revert_company_content_change: 'Hoàn tác nội dung trang công ty',
  require_company_content_review: 'Bật duyệt trước nội dung trang công ty',
  release_company_content_review: 'Tắt duyệt trước nội dung trang công ty',
  resolve_company_report: 'Kết luận báo cáo công ty',
  reverse_company_report: 'Gỡ kết luận báo cáo công ty',

  // Thao tác từ management command / seed.
  mark_email_verified: 'Đánh dấu email đã xác minh',
}

export const AUDIT_SOURCE_LABELS = {
  api: 'Giao diện quản trị',
  management_command: 'Dòng lệnh',
  seed: 'Khởi tạo hệ thống',
}

export function auditActionLabel(action) {
  return AUDIT_ACTION_LABELS[action] || action
}

export function auditSourceLabel(source) {
  return AUDIT_SOURCE_LABELS[source] || source
}
