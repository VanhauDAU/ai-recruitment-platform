import api from '@/shared/api/client'

export async function getLinkGroups(placement) {
  const { data } = await api.get('/public/site/link-groups/', { params: placement ? { placement } : {} })
  return data
}

export async function getSiteSettings() {
  const { data } = await api.get('/public/site/settings/')
  return data
}
