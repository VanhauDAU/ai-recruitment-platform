import api from '@/shared/api/client'

export async function getBlogPosts(params = {}) {
  const { data } = await api.get('/public/blog/', { params })
  return data
}

export async function getBlogHome() {
  const { data } = await api.get('/public/blog/home/')
  return data
}

export async function getBlogPost(slug) {
  const { data } = await api.get(`/public/blog/${slug}/`)
  return data
}

export async function getBlogCategories() {
  const { data } = await api.get('/public/blog/categories/')
  return data
}

export async function getBlogPinnedPosts() {
  const { data } = await api.get('/public/blog/pinned/')
  return data
}
