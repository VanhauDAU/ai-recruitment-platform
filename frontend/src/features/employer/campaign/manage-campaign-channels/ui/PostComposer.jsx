import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Copy, Link2, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import {
  campaignKeys,
  generateCampaignChannelContent,
  getSocialConnections,
  scheduleChannelPost,
  updateCampaignChannel,
} from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_INTEGRATIONS_URL } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button, FormField, Menu, Select, SkeletonText, Textarea, TextLink } from '@/shared/ui/core'
import { StickyActions } from '@/shared/ui/layout'
import { copyText, linkLabel, postText } from '../lib/channel-kinds'
import { plannedTimes, schedulePresets, scheduledDate } from '../lib/post-schedule'
import { useRefreshChannels } from '../model/use-campaign-channels'
import PostScheduleFields from './PostScheduleFields'
import SocialPostPreview from './SocialPostPreview'

const MESSAGE_ID = 'post-message'
const FALLBACK_NOTES = {
  ai_disabled: () => m.employer_campaign_content_ai_disabled(),
  ai_failed: () => m.employer_campaign_content_ai_failed(),
}
const TARGETS = [
  { value: 'landing', label: () => m.employer_campaign_post_target_landing(), hint: () => m.employer_campaign_post_target_landing_hint() },
  { value: 'job', label: () => m.employer_campaign_post_target_job(), hint: () => m.employer_campaign_post_target_job_hint() },
  { value: 'company', label: () => m.employer_campaign_post_target_company(), hint: () => m.employer_campaign_post_target_company_hint() },
]
const sameJobs = (a = [], b = []) => a.length === b.length && a.every((id) => b.includes(id))

// Chọn tin trong bài bằng chip; để trống là tin mới nhất đang mở.
function JobChips({ options, value = [], onChange }) {
  if (!options.length) return <p className="text-[13px] text-fg-muted">{m.employer_campaign_post_no_jobs()}</p>
  const toggle = (id) => onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-1.5">
        {options.map((job) => {
          const active = value.includes(job.value)
          return (
            <button
              key={job.value}
              type="button"
              title={job.label}
              aria-pressed={active}
              className={`max-w-52 truncate rounded-full border px-2.5 py-0.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-brand ${active ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line text-fg-muted hover:border-brand'}`}
              onClick={() => toggle(job.value)}
            >
              {job.label}
            </button>
          )
        })}
      </div>
      {!value.length && <p className="text-xs text-fg-subtle">{m.employer_campaign_post_jobs_default()}</p>}
    </div>
  )
}

function Preview({ campaign, channel, network, page, autoPost }) {
  const values = useWatch()
  const scheduled = scheduledDate(values.scheduled_date, values.scheduled_time)
  let meta = channel.kind_label
  if (autoPost) meta = values.timing === 'now' || !scheduled ? m.employer_campaign_fb_just_now() : formatDateTime(scheduled)
  return (
    <aside className="flex flex-col gap-2.5 rounded-xl bg-subtle p-3.5 lg:sticky lg:top-0">
      <p className="text-[13px] text-fg-muted">{autoPost ? m.employer_campaign_fb_preview({ network: network.platform }) : m.employer_campaign_preview_manual()}</p>
      <SocialPostPreview
        name={autoPost ? page?.account_name || network.label : channel.label}
        avatarUrl={autoPost ? page?.account_picture_url : undefined}
        meta={meta}
        text={values.message || ''}
        images={(values.images || []).map((image) => image.url)}
        link={channel.kind.startsWith('facebook') || channel.kind === 'threads' ? channel.link : ''}
        variant={network?.key}
        imageRatio={network?.capabilities.image_ratio}
        linkTitle={campaign.name}
      />
      {autoPost && campaign.status !== 'active' && (
        <Alert tone="warning" title={m.employer_campaign_fb_not_running()}>{m.employer_campaign_fb_not_running_description()}</Alert>
      )}
    </aside>
  )
}

function ComposerForm({ campaign, channel, network, connections, onBack, onDone }) {
  const queryClient = useQueryClient()
  const refreshChannels = useRefreshChannels(campaign.public_id)
  const autoPost = connections.length > 0
  const initialText = postText(channel.rendered_content)
  const preset = schedulePresets()[0]
  const form = useAppForm({
    defaultValues: {
      jobs: channel.jobs,
      target: channel.target,
      message: initialText,
      connection: connections[0]?.public_id || '',
      timing: 'now',
      scheduled_date: preset.date,
      scheduled_time: preset.time,
      repeats: [7],
      images: [],
    },
  })
  const caret = useRef(null)
  // Tin/link mà nội dung hiện tại được soạn theo; đổi khác thì link trong bài đã cũ.
  const [draftedFor, setDraftedFor] = useState({ jobs: channel.jobs, target: channel.target })
  const [jobs, target, text, timing, connection, repeats] = useWatch({
    control: form.control,
    name: ['jobs', 'target', 'message', 'timing', 'connection', 'repeats'],
  })
  const stale = Boolean(text) && (target !== draftedFor.target || !sameJobs(jobs, draftedFor.jobs))
  const page = connections.find((item) => item.public_id === connection) || connections[0]
  const jobOptions = channel.links.filter((link) => !['landing', 'company'].includes(link.key)).map((link) => ({ value: link.key, label: link.label }))
  const postsKey = campaignKeys.channelPosts(campaign.public_id, channel.public_id)

  // Chèn link theo dõi vào chỗ con trỏ cuối cùng trong ô nội dung; chưa đặt con trỏ thì vào cuối bài.
  function insertLink(link) {
    const current = form.getValues('message') || ''
    const [start, end] = caret.current || [current.length, current.length]
    const before = current.slice(0, start)
    const piece = `${before && !/\s$/.test(before) ? ' ' : ''}${link.url} `
    form.setValue('message', `${before}${piece}${current.slice(end)}`, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
    caret.current = [start + piece.length, start + piece.length]
    message.success(m.employer_campaign_composer_link_inserted({ label: linkLabel(link) }))
    requestAnimationFrame(() => {
      const textarea = document.getElementById(MESSAGE_ID)
      textarea?.focus()
      textarea?.setSelectionRange(...caret.current)
    })
  }

  const generate = useMutation({
    mutationFn: async () => {
      const scope = { jobs: form.getValues('jobs') || [], target: form.getValues('target') }
      await updateCampaignChannel(campaign.public_id, channel.public_id, scope)
      const data = await generateCampaignChannelContent(campaign.public_id, channel.public_id)
      return { ...data, scope }
    },
    onSuccess: (data) => {
      refreshChannels()
      form.setValue('message', postText(data.rendered_content), { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
      setDraftedFor(data.scope)
      message[data.fallback_reason ? 'info' : 'success'](FALLBACK_NOTES[data.fallback_reason]?.() || m.employer_campaign_content_ai_done())
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_campaign_content_generate_error())),
  })
  const submit = useMutation({
    mutationFn: async (data) => {
      // Lưu tin, link và nội dung vào kênh trước để link của bài tự đăng và bản nháp khớp.
      await updateCampaignChannel(campaign.public_id, channel.public_id, {
        jobs: data.jobs || [],
        target: data.target,
        ...(data.message !== initialText && { content: { body: data.message } }),
      })
      if (!autoPost) return
      for (const time of plannedTimes(data)) {
        await scheduleChannelPost(campaign.public_id, channel.public_id, {
          connection: data.connection,
          message: data.message,
          images: data.images.map((image) => image.path),
          scheduled_for: time ? time.toISOString() : null,
        })
      }
    },
    onSuccess: (_, data) => {
      refreshChannels()
      queryClient.invalidateQueries({ queryKey: postsKey })
      if (!autoPost) copyText(data.message, m.employer_campaign_content_copy_label(), message)
      else if (data.timing === 'now') message.success(m.employer_campaign_fb_sent({ network: network.platform }))
      else message.success(m.employer_campaign_fb_scheduled({ count: plannedTimes(data).length }))
      onDone()
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: postsKey })
      message.error(getApiErrorMessage(error, m.employer_campaign_fb_schedule_error()))
    },
  })

  let submitLabel = m.employer_campaign_composer_save_copy()
  if (autoPost && timing === 'now') submitLabel = m.employer_campaign_fb_post_now()
  else if (autoPost && timing === 'series') submitLabel = m.employer_campaign_fb_schedule_count({ count: repeats.length + 1 })
  else if (autoPost) submitLabel = m.employer_campaign_fb_schedule()

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-5" onSubmit={form.handleSubmit((data) => submit.mutate(data))}>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <FormField name="jobs" label={m.employer_campaign_post_jobs()} group>
                {({ value, onChange }) => <JobChips options={jobOptions} value={value} onChange={onChange} />}
              </FormField>
              <FormField name="target" label={m.employer_campaign_post_target()} description={TARGETS.find((item) => item.value === target)?.hint()}>
                <Select options={TARGETS.map((item) => ({ value: item.value, label: item.label() }))} />
              </FormField>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={MESSAGE_ID} className="text-sm font-medium text-fg">{m.employer_campaign_fb_content()}</label>
                <span className="flex flex-wrap gap-1.5">
                  <Menu
                    width={320}
                    trigger={<Button size="sm" icon={<Link2 aria-hidden />}>{m.employer_campaign_composer_insert_link()}</Button>}
                    items={channel.links.map((link) => ({ key: link.key, label: <span className="block truncate">{linkLabel(link)}</span>, onSelect: () => insertLink(link) }))}
                  />
                  <Button size="sm" icon={<Sparkles aria-hidden />} loading={generate.isPending} onClick={() => generate.mutate()}>
                    {text ? m.employer_campaign_content_regenerate() : m.employer_campaign_content_generate()}
                  </Button>
                </span>
              </div>
              {stale && <p role="status" className="rounded-lg bg-warning-soft px-3 py-1.5 text-[13px] text-fg">{m.employer_campaign_post_regenerate_hint()}</p>}
              <FormField
                name="message"
                id={MESSAGE_ID}
                description={m.employer_campaign_composer_message_hint()}
                rules={{ validate: (value) => Boolean(value.trim()) || m.employer_campaign_fb_content_required() }}
              >
                <Textarea
                  rows={9}
                  maxLength={network?.capabilities.max_chars ?? 3000}
                  showCount
                  placeholder={m.employer_campaign_composer_message_placeholder()}
                  onSelect={(event) => { caret.current = [event.target.selectionStart, event.target.selectionEnd] }}
                />
              </FormField>
            </div>
            {autoPost && <PostScheduleFields campaign={campaign} channel={channel} network={network} connections={connections} />}
          </div>
          <Preview campaign={campaign} channel={channel} network={network} page={page} autoPost={autoPost} />
        </div>
        <StickyActions>
          <Button icon={<ArrowLeft aria-hidden />} disabled={submit.isPending} onClick={onBack}>{m.employer_campaign_composer_back()}</Button>
          <Button type="submit" variant="primary" icon={autoPost ? null : <Copy aria-hidden />} loading={submit.isPending}>{submitLabel}</Button>
        </StickyActions>
      </form>
    </FormProvider>
  )
}

/**
 * Soạn một bài của kênh, là một màn trong Sheet chi tiết kênh: tin trong bài, link dẫn tới,
 * nội dung (AI hoặc tự viết) và xem trước. Kênh có mạng tự đăng đã kết nối thì đăng ngay hoặc
 * hẹn giờ; còn lại lưu rồi sao chép để tự đăng.
 */
export default function PostComposer({ campaign, channel, network, onBack, onDone }) {
  const connectionsQuery = useQuery({ queryKey: campaignKeys.socialConnections, queryFn: getSocialConnections, enabled: Boolean(network) })
  const connections = (connectionsQuery.data || []).filter((item) => item.status === 'connected' && item.network === network?.key)
  if (network && connectionsQuery.isPending) return <SkeletonText lines={8} />
  return (
    <div className="flex flex-col gap-4">
      {network && !connections.length && (
        <Alert tone="info" title={m.employer_campaign_fb_no_connection({ network: network.label })}>
          {m.employer_campaign_fb_connect_prefix({ network: network.label })}
          <TextLink to={EMPLOYER_INTEGRATIONS_URL}>{m.employer_campaign_fb_account_settings()}</TextLink>
          {m.employer_campaign_fb_connect_suffix()}
        </Alert>
      )}
      <ComposerForm campaign={campaign} channel={channel} network={network} connections={connections} onBack={onBack} onDone={onDone} />
    </div>
  )
}
