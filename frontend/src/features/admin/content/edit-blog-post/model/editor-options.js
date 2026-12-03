const ACTION_COPY = {
  publish: ['Xuất bản', 'Nội dung này sẽ hiển thị cho ứng viên ngay lập tức.', 'Xuất bản'],
  archive: ['Gỡ bài viết', 'Bài sẽ biến mất khỏi phía ứng viên và bản sửa đang có sẽ bị hủy.', 'Gỡ bài'],
  restore: ['Khôi phục về nháp', 'Bài trở về nháp; xuất bản lại khi sẵn sàng.', 'Khôi phục'],
  'discard-draft': ['Hủy bản nháp', 'Thao tác này không thể hoàn tác.', 'Hủy bản nháp'],
}

const PUBLISH_EDIT_COPY = ['Xuất bản bản sửa', 'Bản sửa sẽ thay thế nội dung đang hiển thị cho ứng viên ngay lập tức.', 'Xuất bản']

export function getActionCopy(action, editorialState) {
  if (action === 'publish' && editorialState === 'published_with_draft') return PUBLISH_EDIT_COPY
  return ACTION_COPY[action]
}

export const EMPTY_FORM_VALUES = {
  title: '',
  summary: '',
  content: '',
  category_public_id: '',
  tag_public_ids: [],
  related_job_category_id: null,
  seo_title: '',
  seo_description: '',
  thumbnail_storage_key: '',
  thumbnail_url: '',
}

export function toFormValues(version) {
  if (!version) return EMPTY_FORM_VALUES
  return {
    title: version.title || '',
    summary: version.summary || '',
    content: version.content || '',
    category_public_id: version.category?.public_id || '',
    tag_public_ids: version.tags?.map((tag) => tag.public_id) || [],
    related_job_category_id: version.related_job_category?.id || null,
    seo_title: version.seo_title || '',
    seo_description: version.seo_description || '',
    thumbnail_storage_key: version.thumbnail_storage_key || '',
    thumbnail_url: version.thumbnail_url || '',
  }
}

/**
 * Giá trị form → payload API: bỏ URL xem trước (server chỉ nhận khóa lưu trữ); chưa chọn danh mục
 * thì không gửi (bản nháp tự lưu khi mới có tiêu đề), bỏ chọn việc làm liên quan thì gửi null.
 */
export function toPayload({ thumbnail_url: _preview, ...values }) {
  return {
    ...values,
    category_public_id: values.category_public_id || undefined,
    related_job_category_id: values.related_job_category_id || null,
  }
}
