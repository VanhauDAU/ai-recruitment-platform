// Khóa query của hộp thoại "Độ phù hợp": chỉ feature này đọc nên khai báo tại đây.
const root = ['job-fit']

export const jobFitKeys = {
  all: root,
  cvs: () => [...root, 'cvs'],
  recent: (jobSlug) => [...root, 'recent', jobSlug],
  analysis: (publicId) => [...root, 'analysis', publicId],
}
