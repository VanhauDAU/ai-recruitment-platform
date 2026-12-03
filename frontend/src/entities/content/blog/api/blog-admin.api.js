import api from '@/shared/api/client'

function data(request) {
  return request.then((response) => response.data)
}

export function getAdminBlogPosts(params = {}, { signal } = {}) {
  return data(api.get('/admin/blog/posts/', { params, signal }))
}

export function getAdminBlogSummary({ signal } = {}) {
  return data(api.get('/admin/blog/posts/summary/', { signal }))
}

export function getAdminBlogPost(publicId, { signal } = {}) {
  return data(api.get(`/admin/blog/posts/${publicId}/`, { signal }))
}

export function createAdminBlogPost(payload) {
  return data(api.post('/admin/blog/posts/', payload))
}

export function saveAdminBlogDraft(publicId, payload) {
  return data(api.patch(`/admin/blog/posts/${publicId}/draft/`, payload))
}

export function runAdminBlogAction(publicId, action, payload = {}) {
  return data(api.post(`/admin/blog/posts/${publicId}/${action}/`, payload))
}

export function getAdminBlogCategories({ signal } = {}) {
  return data(api.get('/admin/blog/categories/', { signal }))
}

export function createAdminBlogCategory(payload) {
  return data(api.post('/admin/blog/categories/', payload))
}

export function updateAdminBlogCategory(publicId, payload) {
  return data(api.patch(`/admin/blog/categories/${publicId}/`, payload))
}

export function reorderAdminBlogCategories(publicIds) {
  return data(api.post('/admin/blog/categories/reorder/', { public_ids: publicIds }))
}

export function getAdminBlogTags(params = {}, { signal } = {}) {
  return data(api.get('/admin/blog/tags/', { params, signal }))
}

export function createAdminBlogTag(payload) {
  return data(api.post('/admin/blog/tags/', payload))
}

export function updateAdminBlogTag(publicId, payload) {
  return data(api.patch(`/admin/blog/tags/${publicId}/`, payload))
}

export function deleteAdminBlogTag(publicId) {
  return data(api.delete(`/admin/blog/tags/${publicId}/`))
}

export function mergeAdminBlogTag(publicId, targetPublicId) {
  return data(api.post(`/admin/blog/tags/${publicId}/merge/`, {
    target_public_id: targetPublicId,
  }))
}

export function getAdminBlogPins({ signal } = {}) {
  return data(api.get('/admin/blog/pins/', { signal }))
}

export function createAdminBlogPin(payload) {
  return data(api.post('/admin/blog/pins/', payload))
}

export function updateAdminBlogPin(publicId, payload) {
  return data(api.patch(`/admin/blog/pins/${publicId}/`, payload))
}

export function deleteAdminBlogPin(publicId) {
  return data(api.delete(`/admin/blog/pins/${publicId}/`))
}

export function reorderAdminBlogPins(publicIds) {
  return data(api.post('/admin/blog/pins/reorder/', { public_ids: publicIds }))
}

async function upload(path, file) {
  const body = new FormData()
  body.append('file', file)
  return data(api.post(path, body))
}

export function uploadAdminBlogContentImage(file) {
  return upload('/admin/blog/uploads/', file)
}

export function getAdminBlogMedia(params = {}, { signal } = {}) {
  return data(api.get('/admin/blog/uploads/', { params, signal }))
}

export function uploadAdminBlogThumbnail(file) {
  return upload('/admin/blog/thumbnails/', file)
}

export function importAdminBlogThumbnail(url) {
  return data(api.post('/admin/blog/thumbnails/', { url }))
}
