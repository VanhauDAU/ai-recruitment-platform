import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import './security-center.css'

/**
 * Khung trang "Bảo mật & dữ liệu": menu mục chia khu bên trái (như Cấu hình hệ thống),
 * tiêu đề + mô tả một dòng của mục đang mở, nội dung bên phải.
 * `sections`: `[{ key, area, areaLabel, label, description, icon, href, count }]`.
 */
export default function SecurityCenterShell({ sections, activeKey, children }) {
  const active = sections.find((section) => section.key === activeKey)
  const navRef = useRef(null)
  // Màn hẹp: menu là dải chip cuộn ngang, đưa mục đang mở vào tầm nhìn.
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [activeKey])
  const areas = []
  sections.forEach((section) => {
    const area = areas.find((item) => item.key === section.area)
    if (area) area.sections.push(section)
    else areas.push({ key: section.area, label: section.areaLabel, sections: [section] })
  })
  return (
    <div className="sec-layout">
      <nav ref={navRef} className="sec-nav" aria-label={m.admin_security_center_nav()}>
        {areas.map((area) => (
          <div key={area.key} className="sec-nav__area">
            <p className="sec-nav__area-label">{area.label}</p>
            {area.sections.map((section) => (
              <Link
                key={section.key}
                to={section.href}
                className="sec-nav__item"
                aria-current={section.key === activeKey ? 'page' : undefined}
              >
                {section.icon}
                <span className="sec-nav__label">{section.label}</span>
                {section.count > 0 && <span className="sec-nav__count">{section.count > 99 ? '99+' : section.count}</span>}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="sec-main">
        {active && (
          <header>
            <h2 className="sec-head__title">{active.label}</h2>
            {active.description && <p className="sec-head__desc">{active.description}</p>}
          </header>
        )}
        {children}
      </div>
    </div>
  )
}
