import { CheckIcon, GlobeIcon } from 'lucide-react'
import { useState } from 'react'
import { useSession } from '@/entities/account/session'
import { changeLocale, getLocale, m, SUPPORTED_LOCALES } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { allowNextUnload, hasUnsavedChanges } from '@/shared/lib/unsaved-changes'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Button, Menu } from '@/shared/ui/core'
import { savePreferredLanguage } from '../api/preferred-language.api'

const LANGUAGE_LABELS = { vi: m.common_language_vi, en: m.common_language_en }

export default function LanguageSwitcher({ className }) {
  const { isAuthenticated } = useSession()
  const [saving, setSaving] = useState(false)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const current = getLocale()

  const switchTo = async (locale) => {
    if (isAuthenticated) {
      setSaving(true)
      try {
        await savePreferredLanguage(locale)
      } catch {
        setSaving(false)
        toast.error(m.common_language_save_failed())
        return
      }
    }
    const restoreUnloadWarning = allowNextUnload()
    if (!changeLocale(locale)) {
      restoreUnloadWarning()
      setSaving(false)
    }
  }

  const handleChange = (locale) => {
    if (locale === current || saving) return
    if (!hasUnsavedChanges()) {
      switchTo(locale)
      return
    }
    requestConfirmation({
      title: m.common_language_unsaved_title(),
      description: m.common_language_unsaved_description(),
      confirmText: m.common_language_unsaved_confirm(),
      cancelText: m.common_language_unsaved_cancel(),
      danger: true,
      onConfirm: () => switchTo(locale),
    })
  }

  return (
    <>
      <Menu
        trigger={(
          <Button variant="ghost" size="sm" disabled={saving} aria-label={m.common_language_switcher_label()} icon={<GlobeIcon aria-hidden />} className={className}>
            <span className="uppercase">{current}</span>
          </Button>
        )}
        items={SUPPORTED_LOCALES.map((locale) => ({
          key: locale,
          label: LANGUAGE_LABELS[locale](),
          icon: locale === current ? <CheckIcon aria-hidden /> : <span aria-hidden />,
          onSelect: () => handleChange(locale),
        }))}
      />
      {confirmationModal}
    </>
  )
}
