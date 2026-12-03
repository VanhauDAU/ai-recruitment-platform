import { useFormContext, useWatch } from 'react-hook-form'
import {
  ANNOUNCEMENT_DISMISS_MODES,
  ANNOUNCEMENT_KINDS,
} from '@/entities/content/announcement'
import { m } from '@/shared/config/i18n'
import {
  Alert,
  CheckboxGroup,
  DatePicker,
  FormField,
  Input,
  NumberField,
  Select,
  Slider,
  Textarea,
  TimeField,
} from '@/shared/ui/core'
import {
  ANIMATION_OPTIONS,
  AUDIENCE_OPTIONS,
  DISMISS_OPTIONS,
  ICON_OPTIONS,
  KIND_OPTIONS,
  ROLE_OPTIONS,
  SURFACE_OPTIONS,
} from '../model/announcement-options'
import { vnDateTimeIso, vnDateTimeParts } from '../model/editor-model'
import { simulateAnnouncementPriority } from '../model/priority-simulator'
import AnnouncementCtaFields from './AnnouncementCtaFields'
import AnnouncementPreview from './AnnouncementPreview'
import AnnouncementRouteTargetFields from './AnnouncementRouteTargetFields'
import AnnouncementVisualFields from './AnnouncementVisualFields'

const GRID = 'grid gap-4 sm:grid-cols-2'
const WIDE = 'sm:col-span-2'
const requiredText = (text) => (value) => Boolean(value?.trim()) || text
const requiredList = (text) => (value) => (value?.length ?? 0) > 0 || text

export function ContentStep({ detail }) {
  return (
    <div className={GRID}>
      <FormField
        className={WIDE}
        name="internal_name"
        label="Tên vận hành"
        description="Chỉ quản trị viên nhìn thấy. Tên đã tạo được đổi bằng hành động riêng."
        rules={{ validate: requiredText('Nhập tên vận hành.') }}
        required
      >
        <Input maxLength={200} placeholder="Ví dụ: Bảo trì hệ thống 02/08" readOnly={Boolean(detail)} />
      </FormField>
      <FormField className={WIDE} name="message_vi" label="Nội dung tiếng Việt" rules={{ validate: requiredText('Nhập nội dung tiếng Việt.') }} required>
        <Textarea rows={3} maxLength={500} showCount />
      </FormField>
      <FormField name="badge_vi" label="Badge tiếng Việt">
        <Input maxLength={80} placeholder="Mới, Quan trọng…" />
      </FormField>
      <FormField name="badge_en" label="Badge tiếng Anh">
        <Input maxLength={80} placeholder="Fallback về tiếng Việt khi để trống" />
      </FormField>
      <FormField className={WIDE} name="message_en" label="Nội dung tiếng Anh">
        <Textarea rows={2} maxLength={500} showCount placeholder="Để trống sẽ fallback về tiếng Việt" />
      </FormField>
    </div>
  )
}

export function TypeStep() {
  const { setValue } = useFormContext()
  const [kind, dismissMode] = useWatch({ name: ['kind', 'dismiss_mode'] })
  const lockCritical = (event) => {
    if (event.target.value === ANNOUNCEMENT_KINDS.CRITICAL) setValue('dismiss_mode', ANNOUNCEMENT_DISMISS_MODES.LOCKED)
  }
  return (
    <div className={GRID}>
      <FormField name="kind" label="Loại thông tin" rules={{ required: true, onChange: lockCritical }}>
        <Select options={KIND_OPTIONS} />
      </FormField>
      <FormField name="icon" label="Biểu tượng"><Select options={ICON_OPTIONS} /></FormField>
      <AnnouncementCtaFields />
      <FormField name="dismiss_mode" label="Khả năng đóng">
        <Select options={DISMISS_OPTIONS} disabled={kind === ANNOUNCEMENT_KINDS.CRITICAL} />
      </FormField>
      {dismissMode === ANNOUNCEMENT_DISMISS_MODES.SNOOZE && (
        <FormField name="snooze_seconds" label="Nhắc lại sau (giây)" rules={{ required: 'Nhập thời gian snooze.' }}>
          <NumberField min={60} />
        </FormField>
      )}
      <AnnouncementVisualFields />
    </div>
  )
}

export function TargetStep() {
  return (
    <div className="grid gap-4">
      <FormField group name="surfaces" label="Surface hiển thị" rules={{ validate: requiredList('Chọn ít nhất một surface.') }} required>
        <CheckboxGroup direction="row" options={SURFACE_OPTIONS} />
      </FormField>
      <FormField group name="auth_audiences" label="Trạng thái đăng nhập" rules={{ validate: requiredList('Chọn ít nhất một audience.') }} required>
        <CheckboxGroup direction="row" options={AUDIENCE_OPTIONS} />
      </FormField>
      <FormField group name="roles" label="Giới hạn role" description="Để trống để áp dụng cho mọi role phù hợp với surface.">
        <CheckboxGroup direction="row" options={ROLE_OPTIONS} />
      </FormField>
      <AnnouncementRouteTargetFields />
    </div>
  )
}

/** Ngày + giờ theo giờ Việt Nam; giá trị form là ISO UTC (hoặc `null`). */
function VnDateTimeInput({ name, value, onChange }) {
  const { date, time } = vnDateTimeParts(value)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
      <DatePicker allowClear value={date} onChange={(next) => onChange(vnDateTimeIso(next, time))} />
      <TimeField
        id={`${name}-time`}
        aria-label={m.admin_announcement_time()}
        value={time}
        disabled={!date}
        onChange={(next) => onChange(vnDateTimeIso(date, next))}
      />
    </div>
  )
}

export function ScheduleStep() {
  return (
    <div className={GRID}>
      <FormField name="starts_at" label="Bắt đầu (Asia/Ho_Chi_Minh)">
        {(field) => <VnDateTimeInput name={field.name} value={field.value} onChange={field.onChange} />}
      </FormField>
      <FormField name="ends_at" label="Kết thúc (Asia/Ho_Chi_Minh)">
        {(field) => <VnDateTimeInput name={field.name} value={field.value} onChange={field.onChange} />}
      </FormField>
      <FormField
        className={WIDE}
        id="announcement-priority"
        name="priority"
        label="Thứ tự trong cùng hạng"
        description="Số lớn chạy trước. Tất cả thông báo thuộc hạng cao nhất vẫn luân phiên, không hiển thị đồng thời."
      >
        {(field) => (
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-4">
            <Slider id="announcement-priority-slider" aria-labelledby="announcement-priority-label" min={0} max={1000} value={field.value ?? 0} onChange={field.onChange} />
            <NumberField ref={field.ref} min={0} max={1000} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />
          </div>
        )}
      </FormField>
      <FormField name="animation" label="Animation"><Select options={ANIMATION_OPTIONS} /></FormField>
      <FormField name="display_seconds" label="Thời gian mỗi thông báo">
        <NumberField min={4} max={15} suffix="giây" />
      </FormField>
      <Alert className={WIDE} tone="info" title="Lifecycle lưu ở UTC; giao diện nhập và hiển thị theo Asia/Ho_Chi_Minh." />
    </div>
  )
}

export function PreviewStep({ announcements }) {
  const values = useWatch()
  const simulation = simulateAnnouncementPriority(values, announcements)
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(16rem,0.75fr)]">
      <AnnouncementPreview values={values} />
      <section className="grid content-start gap-3 rounded-xl border border-line p-4" aria-label="Mô phỏng ưu tiên">
        <span className="justify-self-start rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-strong">{simulation.tierLabel}</span>
        <h3 className="font-semibold text-fg">Mô phỏng xung đột hiển thị</h3>
        <p className="text-sm text-fg-muted">Surface: {simulation.surfaces.join(', ') || 'Chưa chọn'}</p>
        {simulation.messages.map((text) => <Alert key={text} tone="info" title={text} />)}
        {simulation.conflicts.length > 0 ? (
          <div className="grid gap-2 rounded-lg border border-line bg-warning-soft p-3 text-xs">
            <strong className="text-fg">Thông báo có thể cạnh tranh</strong>
            {simulation.conflicts.slice(0, 5).map((item) => (
              <div key={item.public_id} className="flex justify-between gap-3 text-fg-muted">
                <span className="min-w-0 truncate">{item.internal_name}</span>
                <span className="shrink-0">Hạng {item.tier} · {item.priority ?? 0}</span>
              </div>
            ))}
          </div>
        ) : (
          <Alert tone="success" title="Không thấy xung đột cùng hoặc cao hơn." />
        )}
      </section>
    </div>
  )
}
