import { m } from '@/shared/config/i18n'

export const KNOWLEDGE_ROOT = '/tro-giup'

export function knowledgeCategoryPath(categorySlug) {
  return `${KNOWLEDGE_ROOT}/${categorySlug}`
}

export function knowledgeArticlePath(article) {
  return `${knowledgeCategoryPath(article.category.slug)}/${article.slug}`
}

export function isKnowledgeNotFound(error) {
  return error?.response?.status === 404
}

export const KNOWLEDGE_AUDIENCE_PARAM = 'danh-cho'

// Tab Ứng viên là trang gốc; tab Nhà tuyển dụng thêm ?danh-cho=nha-tuyen-dung.
export const KNOWLEDGE_AUDIENCES = [
  { value: 'candidate', slug: '' },
  { value: 'employer', slug: 'nha-tuyen-dung' },
]

export function knowledgeAudienceLabel(audience) {
  return audience === 'employer' ? m.knowledge_audience_employer() : m.knowledge_audience_candidate()
}

export function knowledgeAudienceFromSlug(slug) {
  return KNOWLEDGE_AUDIENCES.find((item) => item.slug && item.slug === slug)?.value || 'candidate'
}

export function knowledgeAudiencePath(audience) {
  const slug = KNOWLEDGE_AUDIENCES.find((item) => item.value === audience)?.slug
  return slug ? `${KNOWLEDGE_ROOT}?${KNOWLEDGE_AUDIENCE_PARAM}=${slug}` : KNOWLEDGE_ROOT
}
