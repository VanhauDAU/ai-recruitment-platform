const DETAIL_ROUTES = [
  [/^\/viec-lam\/[^/]+$/, '/viec-lam'],
  [/^\/brand\/[^/]+\/tuyen-dung\/[^/]+$/, '/viec-lam'],
  [/^\/mau-cv-tieng-anh\/chi-tiet\/[^/]+$/, '/mau-cv-tieng-anh'],
  [/^\/(mau-cv\/chi-tiet|cv-templates)\/[^/]+$/, '/mau-cv'],
  [/^\/cong-ty\/(?!tim-kiem$)[^/]+$/, '/cong-ty'],
]

export function detailBackFallback(pathname) {
  return DETAIL_ROUTES.find(([pattern]) => pattern.test(pathname))?.[1] ?? null
}
