import { CAMPAIGN_CHANNEL_KINDS } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'

export function postText(content = {}) {
  const tags = (content.hashtags || []).map((tag) => `#${tag.replace(/^#/, '')}`).join(' ')
  return [content.headline, content.body, content.call_to_action, tags].filter(Boolean).join('\n\n')
}

export const summary = (text = '') => text.replace(/\s+/g, ' ').trim()

export async function copyText(text, label, toast) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(m.employer_campaign_copied({ label }))
  } catch {
    toast.error(m.employer_campaign_copy_blocked())
  }
}

export function isPublicLink(link) {
  try {
    const { hostname } = new URL(link)
    return hostname.includes('.') && !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)
  } catch {
    return false
  }
}

export const kindLabel = (kind) => CAMPAIGN_CHANNEL_KINDS.find((item) => item.value === kind)?.label || ''
const normalize = (label) => label.trim().toLowerCase()
export const takenChannelLabels = (channels = []) => new Set(channels.map((channel) => normalize(channel.label)))
export const isLabelTaken = (label, taken) => taken.has(normalize(label))

export function suggestChannelLabel(kind, taken) {
  const base = kindLabel(kind)
  let label = base
  for (let index = 2; taken.has(normalize(label)); index += 1) label = `${base} ${index}`
  return label
}

const PAGE_LABELS = {
  landing: () => m.employer_campaign_post_target_landing(),
  company: () => m.employer_campaign_post_target_company(),
}
export const linkLabel = (link) => PAGE_LABELS[link.key]?.() || m.employer_campaign_link_job({ title: link.label })

export const formatPercent = (value) => (value == null ? '—' : `${formatNumber(value, { maximumFractionDigits: 1 })}%`)
export const percentOf = (part, whole) => (whole ? formatPercent((part * 100) / whole) : '—')
