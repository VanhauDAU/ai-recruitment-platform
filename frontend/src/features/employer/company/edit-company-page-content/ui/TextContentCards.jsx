import { useWatch } from 'react-hook-form'
import { parseCompanyVideoUrl } from '@/entities/company/company'
import { m } from '@/shared/config/i18n'
import { FormField, Input } from '@/shared/ui/core'
import RichTextEditor from '@/shared/ui/rich-text/RichTextEditor'
import { cardStatus, changedFields, contentValue } from '../model/content-form'
import ContentCard from './ContentCard'
import { GalleryField, ImageField } from './ImageFields'

const HTTP_URL = /^https?:\/\/\S+$/i
const PROVIDER_LABELS = { youtube: 'YouTube', vimeo: 'Vimeo' }
const MEDIA_ERROR_FIELDS = { logo_pending: 'logo_file', logo: 'logo_file', cover_pending: 'cover_file', cover: 'cover_file' }

export function HeroCard({ page, readOnly }) {
  const form = page.content_form
  const headline = contentValue(form, 'headline') || ''
  return (
    <ContentCard
      card="hero"
      title={m.employer_company_hero_title()}
      description={m.employer_company_hero_description()}
      {...cardStatus(page, 'hero')}
      readOnly={readOnly}
      defaultValues={{ headline, logo_file: null, cover_file: null }}
      errorName={([field, ...rest]) => [MEDIA_ERROR_FIELDS[field] || field, ...rest]}
      afterSave={(values) => ({ ...values, logo_file: null, cover_file: null })}
      toSubmission={(values) => ({
        changes: changedFields({ headline: (values.headline || '').trim() }, { headline }),
        files: { logo: values.logo_file, cover: values.cover_file },
      })}
    >
      {({ locked }) => (
        <>
          <FormField name="headline" label={m.employer_company_hero_headline()}>
            <Input disabled={locked} maxLength={page.registry.limits?.headline ?? 160} placeholder={m.employer_company_hero_headline_placeholder()} />
          </FormField>
          <div className="grid gap-4">
            <FormField name="logo_file" label="Logo">
              {({ value, onChange }) => (
                <ImageField label="Logo" value={value} onChange={onChange} currentUrl={form.pending?.logo_url || form.published.logo_url} disabled={locked} />
              )}
            </FormField>
            <FormField name="cover_file" label={m.employer_company_cover()}>
              {({ value, onChange }) => (
                <ImageField label={m.employer_company_cover()} wide value={value} onChange={onChange} currentUrl={form.pending?.cover_image_url || form.published.cover_image_url} disabled={locked} />
              )}
            </FormField>
          </div>
        </>
      )}
    </ContentCard>
  )
}

const RICH_TEXT_CARDS = {
  about: { field: 'description', title: m.employer_company_about_title(), label: m.employer_company_about_label() },
  culture: { field: 'culture', title: m.employer_company_culture_title(), label: m.employer_company_culture_label() },
}

export function RichTextCard({ page, card, readOnly }) {
  const { field, title, label } = RICH_TEXT_CARDS[card]
  const initial = contentValue(page.content_form, field) || ''
  return (
    <ContentCard
      card={card}
      title={title}
      {...cardStatus(page, card)}
      readOnly={readOnly}
      defaultValues={{ [field]: initial }}
      toSubmission={(values) => ({ changes: changedFields({ [field]: values[field] || '' }, { [field]: initial }) })}
    >
      {({ locked }) => (
        <FormField name={field} label={label}>
          {({ value, onChange, fieldState }) => (
            <RichTextEditor
              value={value || ''}
              onChange={onChange}
              maxLength={10000}
              disabled={locked}
              error={Boolean(fieldState.error)}
              placeholder={m.employer_company_rich_text_placeholder({ label: label.toLowerCase() })}
            />
          )}
        </FormField>
      )}
    </ContentCard>
  )
}

export function GalleryCard({ page, readOnly }) {
  const form = page.content_form
  const deletions = form.pending?.gallery_deletions || []
  return (
    <ContentCard
      card="gallery"
      title={m.employer_company_gallery_title()}
      {...cardStatus(page, 'gallery')}
      readOnly={readOnly}
      defaultValues={{ gallery: { deletions, files: [] } }}
      errorName={([field, ...rest]) => (['gallery_deletions', 'gallery_pending', 'gallery'].includes(field) ? ['gallery'] : [field, ...rest])}
      afterSave={({ gallery }) => ({ gallery: { deletions: gallery.deletions, files: [] } })}
      toSubmission={({ gallery }) => ({
        changes: changedFields({ gallery_deletions: gallery.deletions }, { gallery_deletions: deletions }),
        files: { gallery: gallery.files },
      })}
    >
      {({ locked }) => (
        <FormField name="gallery" label={m.employer_company_gallery_label()}>
          {({ value, onChange }) => (
            <GalleryField
              value={value}
              onChange={onChange}
              published={form.published.gallery || []}
              additions={form.pending?.gallery_additions || []}
              limit={page.registry.limits?.gallery ?? 10}
              disabled={locked}
            />
          )}
        </FormField>
      )}
    </ContentCard>
  )
}

const videoRule = (value) => !value?.trim() || Boolean(parseCompanyVideoUrl(value)) || m.employer_company_video_invalid()

function VideoHint() {
  const video = parseCompanyVideoUrl(useWatch({ name: 'video_url' }))
  return video ? <p className="m-0 text-sm text-fg-muted" role="status">{m.employer_company_video_hint({ provider: PROVIDER_LABELS[video.provider], id: video.video_id })}</p> : null
}

export function VideoCard({ page, readOnly }) {
  const initial = contentValue(page.content_form, 'video_url') || ''
  return (
    <ContentCard
      card="video"
      title="Video"
      {...cardStatus(page, 'video')}
      readOnly={readOnly}
      defaultValues={{ video_url: initial }}
      toSubmission={(values) => ({ changes: changedFields({ video_url: (values.video_url || '').trim() }, { video_url: initial }) })}
    >
      {({ locked }) => (
        <>
          <FormField name="video_url" label={m.employer_company_video_label()} rules={{ validate: videoRule }}>
            <Input disabled={locked} inputMode="url" maxLength={300} placeholder="https://www.youtube.com/watch?v=…" />
          </FormField>
          <VideoHint />
        </>
      )}
    </ContentCard>
  )
}

export function SocialLinksCard({ page, readOnly }) {
  const networks = page.registry.social_networks || []
  const saved = contentValue(page.content_form, 'social_links') || {}
  const initial = Object.fromEntries(networks.map(({ key }) => [key, saved[key] || '']))
  return (
    <ContentCard
      card="social_links"
      title={m.employer_company_social_title()}
      {...cardStatus(page, 'social_links')}
      readOnly={readOnly}
      defaultValues={{ social_links: initial }}
      toSubmission={(values) => {
        const links = Object.fromEntries(networks.map(({ key }) => [key, (values.social_links?.[key] || '').trim()]))
        return { changes: changedFields({ social_links: links }, { social_links: initial }) }
      }}
    >
      {({ locked }) => (
        <div className="grid gap-4 md:grid-cols-2">
          {networks.map((network) => (
            <FormField
              key={network.key}
              name={`social_links.${network.key}`}
              label={network.label}
              rules={{ validate: (value) => !value?.trim() || HTTP_URL.test(value.trim()) || m.employer_company_social_url_invalid() }}
            >
              <Input disabled={locked} inputMode="url" maxLength={300} placeholder={network.placeholder} />
            </FormField>
          ))}
        </div>
      )}
    </ContentCard>
  )
}
