import { CircleHelpIcon, CopyIcon, HistoryIcon, Undo2Icon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import { Badge, Button, IconButton, Popover } from '@/shared/ui/core'
import { formatSettingValue, isEqual } from '../model/setting-values'
import SettingField from './SettingField'

function Fact({ label, children }) {
  return (
    <>
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="m-0 flex min-w-0 flex-wrap items-center gap-1 [overflow-wrap:anywhere]">{children}</dd>
    </>
  )
}

function HelpContent({ setting, value, onResetDefault, onHistory }) {
  const appliesTo = setting.options?.applies_to || []
  const hasDefault = setting.default_value !== null && setting.default_value !== undefined
  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(setting.key)
      message.success(m.admin_settings_help_copied())
    } catch {
      // Clipboard API có thể bị chặn; key vẫn hiển thị để chọn thủ công.
    }
  }

  return (
    <div className="grid gap-2.5">
      {setting.help && <p className="text-[13px] leading-relaxed whitespace-pre-line">{setting.help}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 text-xs">
        {appliesTo.length > 0 && (
          <Fact label={m.admin_settings_help_applies_to()}>
            {appliesTo.map((place) => <Badge key={place}>{place}</Badge>)}
          </Fact>
        )}
        {hasDefault && (
          <Fact label={m.admin_settings_help_default()}>
            <span>{formatSettingValue(setting, setting.default_value)}</span>
            {!isEqual(value, setting.default_value) && setting.value_type !== 'image' && (
              <Button size="sm" variant="link" onClick={onResetDefault}>{m.admin_settings_help_reset_default()}</Button>
            )}
          </Fact>
        )}
        <Fact label={m.admin_settings_help_public()}>
          {setting.is_public ? m.admin_settings_help_public_yes() : m.admin_settings_help_public_no()}
        </Fact>
        <Fact label={m.admin_settings_help_key()}>
          <code>{setting.key}</code>
          <IconButton size="sm" label={m.admin_settings_help_copy_key()} onClick={copyKey}><CopyIcon aria-hidden /></IconButton>
        </Fact>
        {setting.updated_at && <Fact label={m.admin_settings_help_updated()}>{formatDateTime(setting.updated_at)}</Fact>}
      </dl>
      <Button size="sm" icon={<HistoryIcon aria-hidden />} className="justify-self-start" onClick={onHistory}>{m.admin_settings_help_history()}</Button>
    </div>
  )
}

/** Một dòng cấu hình: nhãn, mô tả, ô nhập, trạng thái đã sửa/lỗi và nút "?". */
export default function SettingRow({
  setting, value, file, dirty, error, blockedBy, highlighted,
  onChange, onFileSelected, onRevert, onHistory,
}) {
  const pending = Boolean(setting.options?.pending)
  // Danh sách object cần cả chiều ngang cho các ô; nhãn nằm phía trên.
  const wide = setting.options?.schema?.item === 'object'
  return (
    <div
      id={`setting-${setting.key}`}
      className={cx(
        '-mx-2 grid scroll-mt-24 gap-x-5 gap-y-1.5 rounded-lg px-2 py-3 transition-colors duration-700 not-first:border-t not-first:border-line motion-reduce:transition-none',
        !wide && 'md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
        highlighted && 'bg-brand-soft',
      )}
    >
      <div>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-semibold">
          <span>{setting.label}</span>
          <Popover
            title={setting.label}
            trigger={(
              <IconButton size="sm" label={m.admin_settings_help_button({ label: setting.label })} className="text-fg-subtle">
                <CircleHelpIcon aria-hidden />
              </IconButton>
            )}
          >
            <HelpContent setting={setting} value={value} onResetDefault={() => onChange(setting.default_value)} onHistory={onHistory} />
          </Popover>
          {pending && <Badge tone="warning">{m.admin_settings_pending_tag()}</Badge>}
          {dirty && <Badge tone="info">{m.admin_settings_modified()}</Badge>}
        </div>
        {setting.description && !pending && <p className="mt-0.5 text-xs leading-normal text-fg-subtle">{setting.description}</p>}
      </div>
      <div className="min-w-0">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <SettingField
              setting={setting}
              value={value}
              onChange={onChange}
              pendingFile={file}
              onFileSelected={onFileSelected}
              disabled={Boolean(blockedBy)}
              invalid={Boolean(error)}
            />
          </div>
          {dirty && (
            <IconButton size="sm" label={m.admin_settings_revert_field()} onClick={onRevert}><Undo2Icon aria-hidden /></IconButton>
          )}
        </div>
        {blockedBy && <p className="mt-1 text-xs text-fg-subtle">{m.admin_settings_depends_on({ label: blockedBy })}</p>}
        {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
      </div>
    </div>
  )
}
