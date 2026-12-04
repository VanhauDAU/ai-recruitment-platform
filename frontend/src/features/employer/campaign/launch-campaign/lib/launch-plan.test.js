// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { jobSelection, launchPlan, planPayload } from './launch-plan'

const overview = {
  draft_jobs: [
    { public_id: 'a', action: 'publish', number_of_vacancies: 3 },
    { public_id: 'b', action: '', number_of_vacancies: 5 },
  ],
  attachable_jobs: [
    { public_id: 'c', action: 'attach', number_of_vacancies: 1 },
    { public_id: 'd', action: '', number_of_vacancies: 2 },
  ],
  campaign_jobs: [],
}

describe('launch plan', () => {
  it('splits planned jobs from the ones still free to add and sums the headcount', () => {
    const plan = launchPlan(overview)

    expect(plan.publish.map((job) => job.public_id)).toEqual(['a'])
    expect(plan.idleDrafts.map((job) => job.public_id)).toEqual(['b'])
    expect(plan.freeLive.map((job) => job.public_id)).toEqual(['d'])
    expect(jobSelection(overview)).toEqual({ toPublish: 1, toAttach: 1, already: 0, total: 2, headcount: 4 })
  })

  it('sends the whole plan back when jobs are added or removed', () => {
    expect(planPayload(overview, { add: { publish: ['b'], attach: ['d'] } }))
      .toEqual({ publishJobIds: ['a', 'b'], attachJobIds: ['c', 'd'] })
    expect(planPayload(overview, { remove: ['a'] })).toEqual({ publishJobIds: [], attachJobIds: ['c'] })
  })
})
