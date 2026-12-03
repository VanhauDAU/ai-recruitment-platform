import { SearchIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useSiteSettings } from '@/entities/system/site-settings'
import { AiRuntimeOverview } from '@/features/admin/system/manage-ai-runtime'
import {
  formatSettingValue,
  isRiskyChange,
  matchesQuery,
  SettingHistoryDrawer,
  SettingPreviews,
  SettingRow,
  SettingsGroupNav,
  SystemParametersPanel,
  useSettingsForm,
} from '@/features/admin/system/manage-site-settings'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Alert, Button, EmptyState, Input, LoadingState, SkeletonText } from '@/shared/ui/core'
import { Page, PageHeader, Panel, StickyActions } from '@/shared/ui/layout'

// Nhóm cũ (trước khi gom nhóm theo ADR-0026) để link/bookmark cũ vẫn mở đúng chỗ.
const LEGACY_GROUPS = { general: 'brand', candidate: 'cv', security: 'operations', upload: 'operations', payment: 'operations' }

const sectionsOf = (settings) => settings.reduce((sections, setting) => {
  const section = sections.find((item) => item.title === setting.section)
  if (section) section.settings.push(setting)
  else sections.push({ title: setting.section, settings: [setting] })
  return sections
}, [])

/** Cấu hình hệ thống: menu nhóm bên trái (nhóm trên URL `?group=`), tìm kiếm mọi nhóm, lưu chung một lần. */
export default function AdminSettings() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const { retry: refreshSiteSettings } = useSiteSettings()
  const form = useSettingsForm()
  const [query, setQuery] = useState('')
  const [historyFor, setHistoryFor] = useState(null)
  const [highlight, setHighlight] = useState(null)
  const { groups, settingsByKey, values, initial, errors, dirtyKeys } = form

  const requested = LEGACY_GROUPS[searchParams.get('group')] || searchParams.get('group')
  const activeKey = groups?.some((group) => group.key === requested) ? requested : groups?.[0]?.key
  const searching = query.trim().length > 0

  const visibleGroups = useMemo(() => (groups || [])
    .map((group) => ({ ...group, settings: group.settings.filter((setting) => matchesQuery(setting, query)) }))
    .filter((group) => (searching ? group.settings.length > 0 : group.key === activeKey)), [groups, query, searching, activeKey])
  const matchCounts = useMemo(() => (searching
    ? Object.fromEntries(visibleGroups.map((group) => [group.key, group.settings.length]))
    : null), [visibleGroups, searching])
  const dirtyGroups = useMemo(() => new Set(dirtyKeys.map((key) => settingsByKey[key]?.group)), [dirtyKeys, settingsByKey])
  const errorGroups = useMemo(() => new Set(Object.keys(errors).map((key) => settingsByKey[key]?.group)), [errors, settingsByKey])

  useEffect(() => {
    if (!highlight) return undefined
    document.getElementById(`setting-${highlight}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    const timer = setTimeout(() => setHighlight(null), 1600)
    return () => clearTimeout(timer)
  }, [highlight, activeKey])

  const selectGroup = (key) => {
    setQuery('')
    const next = new URLSearchParams(searchParams)
    next.set('group', key)
    setSearchParams(next)
  }
  const focusSetting = (key) => {
    const group = settingsByKey[key]?.group
    if (group && group !== activeKey) selectGroup(group)
    else setQuery('')
    setHighlight(key)
  }

  const submit = async () => {
    try {
      const result = await form.save()
      const failed = Object.keys(result.errors)
      if (result.updated.some((key) => settingsByKey[key]?.is_public)) await refreshSiteSettings()
      if (failed.length) {
        message.error(m.admin_settings_save_partial({ count: failed.length }))
        focusSetting(failed[0])
      } else if (result.updated.length) {
        message.success(m.admin_settings_saved())
      }
    } catch {
      message.error(m.admin_settings_save_failed())
    }
  }

  const handleSave = () => {
    const risky = dirtyKeys
      .map((key) => settingsByKey[key])
      .filter((setting) => isRiskyChange(setting, initial[setting.key], values[setting.key]))
    if (!risky.length) {
      submit()
      return
    }
    requestConfirmation({
      title: m.admin_settings_risky_title(),
      confirmText: m.admin_settings_save(),
      cancelText: m.admin_settings_cancel(),
      danger: true,
      description: (
        <>
          <p>{m.admin_settings_risky_description()}</p>
          <ul className="mt-2 list-disc pl-5">
            {risky.map((setting) => (
              <li key={setting.key}>
                <strong>{setting.label}</strong>: {formatSettingValue(setting, initial[setting.key])} → {formatSettingValue(setting, values[setting.key])}
              </li>
            ))}
          </ul>
        </>
      ),
      onConfirm: submit,
    })
  }

  const header = <PageHeader title={m.admin_nav_settings()} />
  if (!groups) {
    return (
      <Page>
        {header}
        {form.loadError ? (
          <Alert
            tone="danger"
            title={m.admin_settings_load_error_title()}
            description={m.admin_settings_load_error_description()}
            action={<Button size="sm" onClick={form.load}>{m.admin_settings_retry()}</Button>}
          />
        ) : (
          <Panel><LoadingState delay={600} fallback={<SkeletonText lines={10} />} /></Panel>
        )}
      </Page>
    )
  }

  const renderRow = (setting) => {
    const parent = settingsByKey[setting.options?.depends_on]
    const blockedBy = parent?.value_type === 'boolean' && !values[parent.key] ? parent.label : null
    return (
      <SettingRow
        key={setting.key}
        setting={setting}
        value={values[setting.key]}
        file={form.files[setting.key]}
        dirty={dirtyKeys.includes(setting.key)}
        error={errors[setting.key]}
        blockedBy={blockedBy}
        highlighted={highlight === setting.key}
        onChange={(value) => form.setValue(setting.key, value)}
        onFileSelected={(file) => form.setFile(setting.key, file)}
        onRevert={() => form.revert(setting.key)}
        onHistory={() => setHistoryFor(setting)}
      />
    )
  }
  const activeGroup = groups.find((group) => group.key === activeKey)
  const resultCount = visibleGroups.reduce((sum, group) => sum + group.settings.length, 0)
  const dirtyCount = dirtyKeys.length

  return (
    <Page>
      {header}
      <div className="grid items-start gap-4 lg:grid-cols-[232px_minmax(0,1fr)]">
        <SettingsGroupNav
          groups={groups}
          activeKey={searching ? null : activeKey}
          dirtyGroups={dirtyGroups}
          errorGroups={errorGroups}
          counts={matchCounts}
          onSelect={selectGroup}
        />
        <div className="grid min-w-0 gap-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2 className="text-base font-semibold">
              {searching ? m.admin_settings_search_results({ count: resultCount, query: query.trim() }) : activeGroup?.label}
            </h2>
            <Input
              className="w-full sm:max-w-xs"
              prefix={<SearchIcon aria-hidden />}
              placeholder={m.admin_settings_search_placeholder()}
              aria-label={m.admin_settings_search_label()}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onClear={() => setQuery('')}
            />
          </div>
          {searching && !resultCount && <EmptyState compact title={m.admin_settings_search_empty({ query: query.trim() })} />}
          {!searching && <SettingPreviews group={activeKey} values={values} settingsByKey={settingsByKey} />}
          {!searching && activeKey === 'ai' && <AiRuntimeOverview />}
          {visibleGroups.map((group) => sectionsOf(group.settings).map((section) => (
            <Panel key={`${group.key}-${section.title}`} title={section.title} description={searching ? group.label : undefined} bodyClassName="py-1">
              {section.settings.map(renderRow)}
            </Panel>
          )))}
          {!searching && activeKey === 'operations' && <SystemParametersPanel />}
          <StickyActions status={dirtyCount ? <span className="font-semibold text-fg">{m.admin_settings_dirty_count({ count: dirtyCount })}</span> : m.admin_settings_no_changes()}>
            <Button disabled={!dirtyCount || form.saving} onClick={form.revertAll}>{m.admin_settings_revert_all()}</Button>
            <Button variant="primary" loading={form.saving} disabled={!dirtyCount} onClick={handleSave}>{m.admin_settings_save()}</Button>
          </StickyActions>
        </div>
      </div>
      <SettingHistoryDrawer
        setting={historyFor}
        onClose={() => setHistoryFor(null)}
        onUseValue={(value) => {
          form.setValue(historyFor.key, value)
          focusSetting(historyFor.key)
          setHistoryFor(null)
        }}
      />
      {confirmationModal}
    </Page>
  )
}
