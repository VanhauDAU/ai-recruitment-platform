import api from '@/shared/api/client'

// Danh sách bài viết (phân trang). Lọc theo ?category / ?tag / ?q / ?page.
export async function getBlogPosts(params = {}) {
  const { data } = await api.get('/public/blog/', { params })
  return data
}

// Trang /blog kiểu magazine: featured + section theo danh mục trong 1 request.
export async function getBlogHome() {
  const { data } = await api.get('/public/blog/home/')
  return data
}

export async function getBlogPost(slug) {
  const { data } = await api.get(`/public/blog/${slug}/`)
  return data
}

// Danh mục cho thanh danh mục ngang — đổi ít nên cache như catalog.
export async function getBlogCategories() {
  const { data } = await api.get('/public/blog/categories/')
  return data
}

// Khối "Tài liệu hỗ trợ tìm việc" ở sidebar chi tiết.
export async function getBlogPinnedPosts() {
  const { data } = await api.get('/public/blog/pinned/')
  return data
}
