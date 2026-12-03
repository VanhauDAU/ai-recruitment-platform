// Blog công khai (trang /blog, header, sidebar) và cổng quản trị dùng hai gốc khóa riêng;
// thao tác quản trị làm mới cả `blogKeys.all` để trang công khai cùng phiên thấy ngay.
const root = ['blog']

export const blogKeys = {
  all: root,
  home: () => [...root, 'home'],
  categories: () => [...root, 'categories'],
  pinned: () => [...root, 'pinned'],
  post: (slug) => [...root, 'post', slug],
  posts: (params = {}) => [...root, 'posts', params],
}

export const adminBlogKeys = {
  root: ['admin-blog'],
  posts: (params = {}) => ['admin-blog', 'posts', params],
  post: (publicId) => ['admin-blog', 'post', publicId],
  summary: ['admin-blog', 'summary'],
  categories: ['admin-blog', 'categories'],
  tags: (params = {}) => ['admin-blog', 'tags', params],
  media: (params = {}) => ['admin-blog', 'media', params],
  pins: ['admin-blog', 'pins'],
}
