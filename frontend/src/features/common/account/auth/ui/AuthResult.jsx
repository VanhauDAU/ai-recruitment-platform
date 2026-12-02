import './auth.css'

/** Màn kết quả của luồng xác thực (đã gửi email, đặt lại xong, liên kết hết hạn...). */
export default function AuthResult({ icon, tone = 'brand', title, children, actions }) {
  return (
    <div className="auth-result">
      <span className="auth-result__icon" data-tone={tone} aria-hidden>{icon}</span>
      <h2 className="auth-result__title">{title}</h2>
      {children && <div className="auth-result__text">{children}</div>}
      {actions && <div className="auth-result__actions">{actions}</div>}
    </div>
  )
}
