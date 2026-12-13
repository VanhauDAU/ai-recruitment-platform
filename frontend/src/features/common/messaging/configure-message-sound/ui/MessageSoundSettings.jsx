import { Bell, BellOff } from 'lucide-react'
import { useId, useState } from 'react'
import { useSession } from '@/entities/account/session'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { Button, Checkbox, Dialog, IconButton } from '@/shared/ui/core'

export default function MessageSoundSettings() {
  const { user, saveMessageSoundPreferences } = useSession()
  const formId = useId()
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  if (!user) return null

  const saved = {
    message_sound_enabled: user.message_sound_enabled ?? true,
    message_sound_volume: user.message_sound_volume ?? 50,
    message_sound_do_not_disturb: user.message_sound_do_not_disturb ?? false,
  }
  const changes = draft && Object.entries(draft).filter(([key, value]) => saved[key] !== value)
  const selected = { ...saved, ...draft }
  const muted = !saved.message_sound_enabled || saved.message_sound_do_not_disturb || !saved.message_sound_volume
  const SoundIcon = muted ? BellOff : Bell
  const label = m.connect_sound_settings()

  function change(key, value) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  async function save(event) {
    event.preventDefault()
    if (saving || !changes.length) return
    setSaving(true)
    setError(false)
    try {
      await saveMessageSoundPreferences(Object.fromEntries(changes))
      setDraft(null)
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <IconButton label={label} aria-haspopup="dialog" onClick={() => { setError(false); setDraft({}) }}>
        <SoundIcon aria-hidden />
      </IconButton>
      {draft && (
        <Dialog
          open
          onClose={() => setDraft(null)}
          dismissible={!saving}
          title={label}
          size="sm"
          footer={<>
            <Button onClick={() => setDraft(null)} disabled={saving}>{m.ui_cancel()}</Button>
            <Button form={formId} type="submit" variant="primary" loading={saving} disabled={!changes.length}>
              {m.connect_sound_save()}
            </Button>
          </>}
        >
          <form id={formId} onSubmit={save} className="grid gap-4">
            <Checkbox
              checked={selected.message_sound_enabled}
              onChange={(value) => change('message_sound_enabled', value)}
              disabled={saving}
            >
              {m.connect_sound_enabled()}
            </Checkbox>
            <Checkbox
              checked={selected.message_sound_do_not_disturb}
              onChange={(value) => change('message_sound_do_not_disturb', value)}
              description={m.connect_sound_dnd_description()}
              disabled={saving}
            >
              {m.connect_sound_dnd()}
            </Checkbox>
            <label>
              <span className="flex justify-between gap-2 text-sm">
                <span>{m.connect_sound_volume()}</span>
                <span aria-hidden>{new Intl.NumberFormat(getIntlLocale(), { style: 'percent' }).format(selected.message_sound_volume / 100)}</span>
              </span>
              <input
                className="h-8 w-full accent-[var(--ds-brand)]"
                type="range"
                name="message_sound_volume"
                min={0}
                max={100}
                value={selected.message_sound_volume}
                onChange={(event) => change('message_sound_volume', Number(event.target.value))}
                disabled={saving}
              />
            </label>
            {error && <p role="alert" className="text-sm">{m.connect_sound_save_error()}</p>}
          </form>
        </Dialog>
      )}
    </>
  )
}
