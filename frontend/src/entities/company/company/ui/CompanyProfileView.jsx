import CompanyHero from './CompanyHero'
import CompanySection from './CompanySection'
import './company-profile.css'

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const NO_SLOTS = {}

function accentValue(value, brandVariable) {
  return HEX_COLOR.test(value || '') ? value : `var(${brandVariable})`
}

function accentStyle(theme) {
  const accent = theme?.accent
  return {
    '--company-accent': accentValue(accent?.primary, '--brand-primary'),
    '--company-accent-hover': accentValue(accent?.hover, '--brand-primary-hover'),
    '--company-accent-soft': accentValue(accent?.soft, '--brand-primary-soft'),
  }
}

export default function CompanyProfileView({
  profile,
  heroActions,
  navigation,
  content,
  sidebarFooter,
  slots = NO_SLOTS,
  preview = false,
}) {
  return (
    <div className="company-profile" style={accentStyle(profile.theme)}>
      <CompanyHero profile={profile} actions={heroActions} titleAs={preview ? 'h2' : 'h1'} />
      {navigation}
      {content || (
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-5">
          {(profile.sections || []).map((section) => (
            <CompanySection key={section.key} section={section} slots={slots} preview={preview} />
          ))}
        </div>
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-[84px]">
          {(profile.sidebar || []).map((block) => (
            <CompanySection key={block.key} section={block} slots={slots} preview={preview} sidebar />
          ))}
          {sidebarFooter}
        </aside>
      </div>
      )}
    </div>
  )
}
