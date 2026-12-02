// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { getJobFormProgress } from './job-form-progress'
import { buildJobPayload, capitalizeTitleWords, createAiJobFormPatch, createJobFormValues, DEFAULT_AUTO_REJECTION_EMAIL, normalizeRichTextHtml } from './job-form-values'

describe('manual job form values', () => {
  it('suggests a 30-day deadline for a new job without replacing an existing deadline', () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const created = createJobFormValues({}, { defaultDeadlineDays: 30 })
    const edited = createJobFormValues(
      { deadline: '2026-12-31' },
      { defaultDeadlineDays: 30 },
    )

    expect(Math.round((new Date(`${created.deadline}T00:00:00`) - today) / 86_400_000)).toBe(30)
    expect(created).not.toHaveProperty('requested_visibility_days')
    expect(edited.deadline).toBe('2026-12-31')
  })

  it('capitalizes the first letter of each title word without lowercasing the remaining characters', () => {
    expect(capitalizeTitleWords('kỹ sư backend iOS - .NET developer')).toBe('Kỹ Sư Backend IOS - .NET Developer')
    expect(capitalizeTitleWords('trưởng/phó phòng (kinh doanh)')).toBe('Trưởng/Phó Phòng (Kinh Doanh)')
  })

  it('decodes legacy rich-text HTML before editing, previewing, or saving it again', () => {
    const legacyHtml = '&amp;lt;ul&amp;gt;&amp;lt;li&amp;gt;Python&amp;lt;/li&amp;gt;&amp;lt;/ul&amp;gt;'

    expect(normalizeRichTextHtml(legacyHtml)).toBe('<ul><li>Python</li></ul>')
    expect(createJobFormValues({ description: legacyHtml }).description).toBe('<ul><li>Python</li></ul>')
    expect(buildJobPayload({ description: legacyHtml }).description).toBe('<ul><li>Python</li></ul>')
  })

  it('keeps the commitment checkbox out of the job payload', () => {
    expect(buildJobPayload({ title: 'Kỹ sư Backend', responsibility_accepted: true }))
      .not.toHaveProperty('responsibility_accepted')
  })

  it('normalizes API detail data for the form without losing domain knowledge or contact emails', () => {
    const values = createJobFormValues({
      deadline: '2026-08-20',
      salary_type: 'fixed',
      salary_min: 15_000_000,
      work_type: 'onsite',
      income_display_type: 'income_at_kpi',
      category_assignments: [
        { category: 12, role: 'primary_specialization' },
        { category: 18, role: 'domain_knowledge' },
        { category: 19, role: 'domain_knowledge' },
      ],
      job_locations: [
        { province_id: 1, location: 2, address_detail: '12 Nguyễn Huệ' },
        { province_id: 1, location: 3, address_detail: '20 Lê Lợi' },
      ],
      job_skills: [
        { skill: 3, importance: 'required' },
        { skill: 4, importance: 'preferred' },
      ],
      job_benefits: [{ benefit: 8 }],
      language_requirements: [{
        id: 9,
        language: 2,
        proficiency_level: 'working',
        certificate: 'IELTS 6.5',
        note: 'Ưu tiên',
        is_required: false,
      }],
      work_schedules: [{ weekday_from: 1, weekday_to: 5, start_time: '08:00:00', end_time: '17:30:00' }],
      application_contact: { emails: [{ email: 'HR@Example.com' }] },
    })

    expect(values.deadline).toBe('2026-08-20')
    expect(values.category_assignments.map((item) => item.category)).toEqual([12])
    expect(values.domain_category_ids).toEqual([18, 19])
    expect(values.work_areas).toEqual([{
      province_id: 1,
      workplaces: [
        { location: 2, address_detail: '12 Nguyễn Huệ', pin: null },
        { location: 3, address_detail: '20 Lê Lợi', pin: null },
      ],
    }])
    expect(values.application_contact.emails).toEqual(['HR@Example.com'])
    expect(values.required_skill_ids).toEqual([3])
    expect(values.preferred_skill_ids).toEqual([4])
    expect(values.benefit_ids).toEqual([8])
    expect(values.work_schedules[0]).toMatchObject({ start_time: '08:00', end_time: '17:30' })
    expect(values.language_requirements).toEqual([{ id: 9, language: 2, proficiency_level: 'working' }])
    expect(values.salary_type).toBe('fixed')
    expect(values.salary_min).toBe(15_000_000)
    expect(values.income_display_type).toBe('income_at_kpi')
    expect(values.work_types).toEqual(['onsite'])
  })

  it.each([
    ['from', 10_000_000, null],
    ['up_to', null, 30_000_000],
  ])('opens a saved %s salary as a two-bound range editor', (
    salaryType,
    salaryMinimum,
    salaryMaximum,
  ) => {
    const values = createJobFormValues({
      salary_type: salaryType,
      salary_min: salaryMinimum,
      salary_max: salaryMaximum,
    })

    expect(values).toMatchObject({
      salary_type: 'range',
      salary_min: salaryMinimum,
      salary_max: salaryMaximum,
    })
  })

  it('keeps an explicitly empty work schedule empty when reopening a job for editing', () => {
    const values = createJobFormValues({
      work_schedules: [],
      work_schedule_note: 'Làm việc linh hoạt theo lịch của đội ngũ.',
    })

    expect(values.work_schedules).toEqual([])
    expect(values.work_schedule_note).toBe('Làm việc linh hoạt theo lịch của đội ngũ.')
  })

  it('provides one default work schedule only for a new job', () => {
    expect(createJobFormValues().work_schedules).toEqual([
      { weekday_from: 1, weekday_to: 5, sort_order: 0 },
    ])
  })

  it('enables stale application handling and leaves the period to the configured default', () => {
    expect(createJobFormValues()).toMatchObject({
      auto_reject_stale_applications: true,
      auto_reject_after_days: null,
      auto_rejection_email_body: DEFAULT_AUTO_REJECTION_EMAIL,
    })
    expect(createJobFormValues({ auto_reject_stale_applications: false })).toMatchObject({
      auto_reject_stale_applications: false,
    })
  })

  it('builds the nested write payload and clears salary fields that do not match the selected type', () => {
    const payload = buildJobPayload({
      title: 'Backend Engineer',
      work_types: ['onsite', 'hybrid'],
      salary_type: 'up_to',
      income_display_type: 'income_at_kpi',
      salary_min: 10_000_000,
      salary_max: 30_000_000,
      category_assignments: [
        { category: 12, role: 'primary_specialization' },
      ],
      domain_category_ids: [18, 19],
      work_areas: [{
        province_id: 1,
        workplaces: [
          { location: 2, address_detail: ' 12 Nguyễn Huệ ' },
          { location: 3, address_detail: ' 20 Lê Lợi ' },
          { location: 4, address_detail: '' },
        ],
      }],
      work_schedules: [{
        weekday_from: 1,
        weekday_to: 5,
        start_time: '08:00',
        end_time: '17:00',
      }, {
        weekday_from: 6,
        weekday_to: 6,
        start_time: '09:00',
        end_time: '',
      }],
      required_skill_ids: [3],
      preferred_skill_ids: [3, 4],
      benefit_ids: [8],
      language_requirements: [{ language: 2, proficiency_level: 'working', certificate: ' IELTS 6.5 ' }],
      application_contact: {
        recipient_name: ' Nguyễn An ',
        phone: ' 0912345678 ',
        emails: ['HR@Example.com'],
      },
    })

    expect(payload.salary_min).toBeNull()
    expect(payload.work_types).toEqual(['onsite', 'hybrid'])
    expect(payload.work_type).toBe('onsite')
    expect(payload.salary_max).toBe(30_000_000)
    expect(payload.income_display_type).toBe('income_at_kpi')
    expect(payload.category_assignments).toEqual([
      { category: 12, role: 'primary_specialization', sort_order: 0 },
      { category: 18, role: 'domain_knowledge', sort_order: 1 },
      { category: 19, role: 'domain_knowledge', sort_order: 2 },
    ])
    expect(payload.job_locations).toEqual([
      { location: 2, address_detail: '12 Nguyễn Huệ', sort_order: 0 },
      { location: 3, address_detail: '20 Lê Lợi', sort_order: 1 },
      { location: 4, address_detail: '', sort_order: 2 },
    ])
    expect(payload.application_contact).toEqual({
      recipient_name: 'Nguyễn An',
      phone: '0912345678',
      emails: [{ email: 'hr@example.com', sort_order: 0 }],
    })
    expect(payload.work_schedules[0]).toMatchObject({ start_time: '08:00:00', end_time: '17:00:00' })
    expect(payload.work_schedules[1]).toMatchObject({ start_time: '09:00:00', end_time: null })
    expect(payload.job_skills).toEqual([
      { skill: 3, importance: 'required', weight: 1 },
      { skill: 4, importance: 'preferred', weight: 1 },
    ])
    expect(payload.job_benefits).toEqual([{ benefit: 8, sort_order: 0 }])
    expect(payload.language_requirements[0]).toEqual({
      language: 2,
      proficiency_level: 'working',
      certificate: '',
      note: '',
      is_required: true,
      sort_order: 0,
    })
    expect(payload.auto_rejection_email_body).toBe('')
    expect(payload).not.toHaveProperty('requested_visibility_days')
  })

  it.each([
    ['income', 10_000_000, null, 'from'],
    ['income', null, 30_000_000, 'up_to'],
    ['income_at_kpi', 10_000_000, null, 'from'],
    ['income_at_kpi', null, 30_000_000, 'up_to'],
  ])('normalizes a one-sided %s salary without losing its income label', (
    incomeDisplayType,
    salaryMinimum,
    salaryMaximum,
    expectedSalaryType,
  ) => {
    const payload = buildJobPayload({
      salary_type: 'range',
      income_display_type: incomeDisplayType,
      salary_min: salaryMinimum,
      salary_max: salaryMaximum,
    })

    expect(payload).toMatchObject({
      salary_type: expectedSalaryType,
      income_display_type: incomeDisplayType,
      salary_min: salaryMinimum,
      salary_max: salaryMaximum,
    })
  })

  it('reports progress for all four manual-entry sections', () => {
    const progress = getJobFormProgress(createJobFormValues({ title: 'Backend Engineer' }))

    expect(progress.map(({ key, completed, total }) => ({ key, completed, total }))).toEqual([
      { key: 'general', completed: 1, total: 6 },
      { key: 'description', completed: 0, total: 4 },
      { key: 'expectations', completed: 0, total: 4 },
      { key: 'application', completed: 1, total: 5 },
    ])
  })

  it('marks workplace progress complete when a ward is selected without address detail', () => {
    const progress = getJobFormProgress({
      work_areas: [{ workplaces: [{ location: 2, address_detail: '' }] }],
    })

    expect(progress[1].items.find((item) => item.label === 'Địa điểm làm việc').done).toBe(true)
  })

  it('maps only allowed AI suggestion fields into the controlled form', () => {
    const patch = createAiJobFormPatch({
      title: 'Kỹ sư Backend',
      description: '<ul><li>Xây API</li></ul>',
      position_level: 'employee',
      employment_type: 'full_time',
      work_types: ['hybrid'],
      category_assignments: [
        { category: 12, role: 'primary_specialization' },
        { category: 18, role: 'domain_knowledge' },
      ],
      job_skills: [
        { skill: 3, importance: 'required' },
        { skill: 3, importance: 'preferred' },
        { skill: 4, importance: 'preferred' },
      ],
      job_benefits: [{ benefit: 8 }],
      salary_min: 99_000_000,
      deadline: '2026-12-31',
      work_areas: [{ location: 1 }],
      application_contact: { phone: '0900000000' },
      gender_requirement: 'male',
      age_min: 25,
      ai_generation_public_id: 'should-not-enter-form',
    })

    expect(patch).toEqual({
      title: 'Kỹ sư Backend',
      description: '<ul><li>Xây API</li></ul>',
      position_level: 'employee',
      employment_type: 'full_time',
      work_types: ['hybrid'],
      category_assignments: [{ category: 12, role: 'primary_specialization', sort_order: 0 }],
      domain_category_ids: [18],
      required_skill_ids: [3],
      preferred_skill_ids: [4],
      benefit_ids: [8],
    })
  })

  it('maps JD-grounded salary, vacancies and language requirements', () => {
    const patch = createAiJobFormPatch({
      title: 'Kỹ sư Backend',
      number_of_vacancies: 3,
      salary_type: 'from',
      salary_min: 15_000_000,
      salary_max: null,
      currency: 'VND',
      language_requirements: [{ language: 2, language_name: 'Tiếng Anh', proficiency_level: 'working' }],
    })

    expect(patch).toEqual({
      title: 'Kỹ sư Backend',
      number_of_vacancies: 3,
      salary_type: 'range',
      salary_min: 15_000_000,
      salary_max: null,
      currency: 'VND',
      language_requirements: [{ language: 2, proficiency_level: 'working', sort_order: 0 }],
    })
  })

  it('never leaks an AI generation identifier from form values into a job payload', () => {
    const payload = buildJobPayload({
      title: 'Kỹ sư Backend',
      ai_generation_public_id: 'generation_1',
    })

    expect(payload).not.toHaveProperty('ai_generation_public_id')
  })

  it('round-trips only the employer pin, never server-derived coordinates', () => {
    const values = createJobFormValues({
      job_locations: [
        { province_id: 1, location: 2, address_detail: '1 Tràng Tiền', latitude: 21.02, longitude: 105.85, coordinate_source: 'employer_pin' },
        { province_id: 1, location: 3, address_detail: '', latitude: 21.03, longitude: 105.84, coordinate_source: 'ward_centroid' },
      ],
    })
    expect(values.work_areas[0].workplaces.map((item) => item.pin)).toEqual([
      { latitude: 21.02, longitude: 105.85 },
      null,
    ])

    const payload = buildJobPayload({ ...values, work_types: ['onsite'] })
    expect(payload.job_locations).toEqual([
      { location: 2, address_detail: '1 Tràng Tiền', latitude: 21.02, longitude: 105.85, sort_order: 0 },
      { location: 3, address_detail: '', sort_order: 1 },
    ])
  })

  it('keeps reasons as field-array rows in the form and plain strings in the payload', () => {
    expect(createJobFormValues({ application_reasons: ['Lương tốt', 'Đội trẻ'] }).application_reasons)
      .toEqual([{ value: 'Lương tốt' }, { value: 'Đội trẻ' }])
    expect(buildJobPayload({ application_reasons: [{ value: ' Lương tốt ' }, { value: '' }] }).application_reasons)
      .toEqual(['Lương tốt'])
  })
})
