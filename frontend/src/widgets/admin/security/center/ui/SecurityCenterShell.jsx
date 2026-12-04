import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { CountBadge } from '@/shared/ui/core'
import './security-center.css'

export default function SecurityCenterShell({ sections, activeKey, children }) {
  const active = sections.find((section) => section.key === activeKey)
  const navRef = useRef(null)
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
                <CountBadge count={section.count} />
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
