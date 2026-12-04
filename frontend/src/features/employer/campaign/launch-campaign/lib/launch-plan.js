// Kế hoạch kích hoạt của chiến dịch chưa chạy: tin nháp sẽ đăng (`publish`) và tin đang hiển thị
// sẽ gắn (`attach`). API lưu cả kế hoạch một lần nên mọi thay đổi gửi lại trọn hai danh sách.

const vacancies = (jobs) => jobs.reduce((sum, job) => sum + (job.number_of_vacancies || 0), 0)

/** Tin theo vai trò trong chiến dịch: sẽ đăng, sẽ gắn, đã chạy, và tin còn chọn thêm được. */
export function launchPlan(overview) {
  return {
    publish: overview.draft_jobs.filter((job) => job.action === 'publish'),
    attach: overview.attachable_jobs.filter((job) => job.action === 'attach'),
    already: overview.campaign_jobs,
    idleDrafts: overview.draft_jobs.filter((job) => job.action !== 'publish'),
    freeLive: overview.attachable_jobs.filter((job) => job.action !== 'attach'),
  }
}

// Chỉ tiêu của chiến dịch là tổng số người cần tuyển của các tin sẽ chạy.
export function jobSelection(overview) {
  const { publish, attach, already } = launchPlan(overview)
  return {
    toPublish: publish.length,
    toAttach: attach.length,
    already: already.length,
    total: publish.length + attach.length + already.length,
    headcount: vacancies([...publish, ...attach, ...already]),
  }
}

/** Payload lưu kế hoạch sau khi thêm (`add`) hoặc bỏ (`remove`) một số tin. */
export function planPayload(overview, { add = { publish: [], attach: [] }, remove = [] } = {}) {
  const { publish, attach } = launchPlan(overview)
  const keep = (jobs, extra) => [...new Set([...jobs.map((job) => job.public_id), ...extra])].filter((id) => !remove.includes(id))
  return { publishJobIds: keep(publish, add.publish), attachJobIds: keep(attach, add.attach) }
}
