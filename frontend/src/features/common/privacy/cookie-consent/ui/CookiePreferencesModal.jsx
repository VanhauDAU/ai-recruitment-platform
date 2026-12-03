import { useState } from 'react'
import { EMPTY_CONSENT } from '@/entities/system/consent'
import { m } from '@/shared/config/i18n'
import { Badge, Button, Dialog, Switch, TextLink } from '@/shared/ui/core'

const GROUPS = [
  { key: 'necessary', title: m.account_cookie_necessary_title(), description: m.account_cookie_necessary_desc(), locked: true },
  { key: 'preferences', title: m.account_cookie_preferences_title(), description: m.account_cookie_preferences_desc() },
  { key: 'analytics', title: m.account_cookie_analytics_title(), description: m.account_cookie_analytics_desc() },
  { key: 'marketing', title: m.account_cookie_marketing_title(), description: m.account_cookie_marketing_desc() },
]

function CookieGroup({ group, checked, onChange }) {
  return (
    <article className="rounded-lg bg-subtle px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-sm font-semibold text-fg">{group.title}</h3>
        {group.locked
          ? <Badge tone="success">{m.account_cookie_always_on()}</Badge>
          : <Switch checked={checked} onChange={onChange} aria-label={checked ? m.account_cookie_switch_on_aria({ title: group.title }) : m.account_cookie_switch_off_aria({ title: group.title })} />}
      </div>
      <p className="mt-2 text-xs leading-5 text-fg-muted">{group.description}</p>
    </article>
  )
}

export default function CookiePreferencesModal({ open, consent, onClose, onSave, saving }) {
  const [draft, setDraft] = useState(EMPTY_CONSENT)
  // Re-seed the draft from the saved consent whenever the dialog opens (or the
  // saved consent changes while open), during render rather than in an effect.
  const [syncedWith, setSyncedWith] = useState({ open: false, consent: null })
  if (syncedWith.open !== open || syncedWith.consent !== consent) {
    setSyncedWith({ open, consent })
    if (open) setDraft({ ...EMPTY_CONSENT, ...consent })
  }

  const save = (next) => onSave(next || draft)
  const acceptAll = () => save({ necessary: true, preferences: true, analytics: true, marketing: true })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      className="ds-native"
      title={m.account_cookie_settings()}
      description={m.account_cookie_settings_desc()}
      footer={(
        <>
          <Button onClick={() => save()} loading={saving}>{m.account_cookie_confirm()}</Button>
          <Button variant="primary" onClick={acceptAll} loading={saving}>{m.account_cookie_accept_all()}</Button>
        </>
      )}
    >
      <div className="flex flex-col gap-2.5">
        {GROUPS.map((group) => (
          <CookieGroup
            key={group.key}
            group={group}
            checked={draft[group.key]}
            onChange={(checked) => setDraft((current) => ({ ...current, [group.key]: checked }))}
          />
        ))}
        <p className="text-xs leading-5 text-fg-subtle">
          {m.account_cookie_footer_before()}<TextLink href="/chinh-sach-cookie">{m.account_cookie_policy()}</TextLink>.
        </p>
      </div>
    </Dialog>
  )
}
