const vacancies = (jobs) => jobs.reduce((sum, job) => sum + (job.number_of_vacancies || 0), 0)

export function launchPlan(overview) {
  return {
    publish: overview.draft_jobs.filter((job) => job.action === 'publish'),
    attach: overview.attachable_jobs.filter((job) => job.action === 'attach'),
    already: overview.campaign_jobs,
    idleDrafts: overview.draft_jobs.filter((job) => job.action !== 'publish'),
    freeLive: overview.attachable_jobs.filter((job) => job.action !== 'attach'),
  }
}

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

export function planPayload(overview, { add = { publish: [], attach: [] }, remove = [] } = {}) {
  const { publish, attach } = launchPlan(overview)
  const keep = (jobs, extra) => [...new Set([...jobs.map((job) => job.public_id), ...extra])].filter((id) => !remove.includes(id))
  return { publishJobIds: keep(publish, add.publish), attachJobIds: keep(attach, add.attach) }
}
