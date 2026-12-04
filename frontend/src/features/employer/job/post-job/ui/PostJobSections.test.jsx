import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider } from 'react-hook-form'
import { MemoryRouter } from 'react-router'
import { createRef, useImperativeHandle } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, localDayKey } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { useAppForm } from '@/shared/lib/forms'
import { withQueryClient } from '@/test/render-with-query-client'
import ApplicationInfoFields from './ApplicationInfoFields'
import AutomaticApplicationStatusFields from './AutomaticApplicationStatusFields'
import JobDescriptionFields from './JobDescriptionFields'
import JobFormProgress from './JobFormProgress'
import JobGeneralFields from './JobGeneralFields'
import JobLocationFields from './JobLocationFields'

const mocks = vi.hoisted(() => ({ getWards: vi.fn() }))
vi.mock('@/entities/system/location/api/location.api', () => ({ getWards: mocks.getWards }))
vi.mock('@/entities/system/site-settings', () => ({ useBasemap: () => null }))
vi.mock('@/entities/application/application', () => ({
  useApplicationRules: () => ({
    auto_reject_default_days: 21,
    auto_reject_after_day_choices: [{ value: 14, label: '2 tuần' }, { value: 21, label: '3 tuần' }],
  }),
}))
vi.mock('@/shared/ui/rich-text/RichTextEditor', () => ({
  default: ({ value, onChange, placeholder }) => <textarea aria-label={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />,
}))

// Form của lần render gần nhất, để test đọc giá trị (`latestForm.current.getValues()`).
const latestForm = createRef()
function Harness({ defaultValues, children }) {
  const form = useAppForm({ defaultValues })
  useImperativeHandle(latestForm, () => form, [form])
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(() => {})}>
        {children}
        <button type="submit">Kiểm tra form</button>
      </form>
    </FormProvider>
  )
}

function renderWithForm(ui, defaultValues = {}) {
  return render(withQueryClient(<MemoryRouter><Harness defaultValues={defaultValues}>{ui}</Harness></MemoryRouter>))
}

describe('job form sections', () => {
  beforeEach(() => mocks.getWards.mockReset().mockResolvedValue([{ id: 11, name: 'Phường Hải Châu' }, { id: 12, name: 'Phường Thanh Khê' }]))

  it('capitalizes the title and checks the salary range across both bounds', async () => {
    const user = userEvent.setup()
    renderWithForm(<JobGeneralFields categories={[]} />, { title: '', salary_type: 'range', salary_min: 20_000_000, salary_max: 10_000_000, currency: 'VND', income_display_type: 'income' })
    await user.type(screen.getByLabelText(/Tiêu đề tin/), 'kỹ sư backend')
    expect(latestForm.current.getValues('title')).toBe('Kỹ Sư Backend')
    await user.click(screen.getByRole('button', { name: 'Kiểm tra form' }))
    expect(await screen.findByText('Mức tối đa phải lớn hơn hoặc bằng mức tối thiểu.')).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Thỏa thuận' }))
    expect(latestForm.current.getValues()).toMatchObject({ salary_type: 'negotiable', salary_min: null, salary_max: null })
    expect(screen.queryByLabelText('Đến mức')).not.toBeInTheDocument()
  })

  it('allows at most three reasons and keeps chosen benefits after collapsing', async () => {
    const user = userEvent.setup()
    const benefits = [{ id: 1, name: 'Bảo hiểm', category: 'welfare' }]
    renderWithForm(<JobDescriptionFields provinces={[]} benefits={benefits} />, { application_reasons: [], benefit_ids: [], work_areas: [{ workplaces: [{}] }], work_schedules: [] })
    for (let count = 0; count < 3; count += 1) await user.click(screen.getByRole('button', { name: `Thêm lý do (${count}/3)` }))
    expect(screen.getByRole('button', { name: 'Thêm lý do (3/3)' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /Thêm thông tin/ }))
    await user.click(screen.getByRole('button', { name: 'Bảo hiểm' }))
    await user.click(screen.getByRole('button', { name: /Thu gọn/ }))
    expect(latestForm.current.getValues('benefit_ids')).toEqual([1])
  })

  it('requires a ward and adds several wards at once from the picker', async () => {
    const user = userEvent.setup()
    renderWithForm(<JobLocationFields provinces={[{ id: 1, name: 'Đà Nẵng' }]} />, { work_areas: [{ province_id: 1, workplaces: [{}] }] })
    await user.click(screen.getByRole('button', { name: 'Kiểm tra form' }))
    expect(await screen.findByText('Chọn phường/xã.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Thêm phường/xã' }))
    const picker = await screen.findByRole('dialog')
    await user.click(await within(picker).findByRole('checkbox', { name: 'Phường Hải Châu' }))
    await user.click(within(picker).getByRole('checkbox', { name: 'Phường Thanh Khê' }))
    await user.click(within(picker).getByRole('button', { name: 'Áp dụng (2)' }))
    await waitFor(() => expect(latestForm.current.getValues('work_areas.0.workplaces').map((item) => item.location)).toEqual([11, 12]))
  })

  it('validates recipient emails and the deadline window', async () => {
    const user = userEvent.setup()
    renderWithForm(<ApplicationInfoFields campaigns={[]} maxDeadlineDays={90} onCreateCampaign={vi.fn()} />, {
      deadline: '2000-01-01', number_of_vacancies: 1, application_contact: { recipient_name: 'An', phone: '0901234567', emails: ['sai-email'] },
    })
    await user.click(screen.getByRole('button', { name: 'Kiểm tra form' }))
    expect(await screen.findByText('Có email chưa đúng định dạng.')).toBeInTheDocument()
    expect(screen.getByText('Hạn nhận hồ sơ phải từ hôm nay trở đi.')).toBeInTheDocument()
  })

  it('keeps the deadline within the end of the selected campaign', async () => {
    const user = userEvent.setup()
    const end = localDayKey(addDays(new Date(), 10))
    const campaigns = [{ public_id: 'camp_1', name: 'Tuyển Backend', target_date: end, is_continuous: false }]
    renderWithForm(<ApplicationInfoFields campaigns={campaigns} maxDeadlineDays={90} onCreateCampaign={vi.fn()} />, {
      deadline: localDayKey(addDays(new Date(), 20)), campaign: 'camp_1', number_of_vacancies: 1,
      application_contact: { recipient_name: 'An', phone: '0901234567', emails: ['hr@example.com'] },
    })
    const endText = formatDate(end)
    expect(screen.getByText(`Chọn đến ${endText} — ngày kết thúc chiến dịch đã chọn.`)).toBeInTheDocument()
    expect(await screen.findByText(`Hạn nhận hồ sơ không được sau ngày kết thúc chiến dịch (${endText}).`)).toBeInTheDocument()

    act(() => latestForm.current.setValue('campaign', null))
    await user.click(screen.getByRole('button', { name: 'Kiểm tra form' }))
    await waitFor(() => expect(screen.queryByText(/sau ngày kết thúc chiến dịch/)).not.toBeInTheDocument())
  })

  it('fills the served default period and needs an email body while the policy is on', async () => {
    const user = userEvent.setup()
    renderWithForm(<AutomaticApplicationStatusFields />, { auto_reject_stale_applications: true, auto_reject_after_days: null, auto_rejection_email_body: '' })
    await waitFor(() => expect(latestForm.current.getValues('auto_reject_after_days')).toBe(21))
    const toggle = screen.getByRole('button', { name: /Tự động cập nhật trạng thái hồ sơ/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveTextContent('Đang bật · hồ sơ chưa xử lý tự chuyển sau 3 tuần')
    await user.click(screen.getByRole('button', { name: 'Kiểm tra form' }))
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByText('Nhập nội dung email thông báo cho ứng viên.')).toBeInTheDocument()

    await user.click(screen.getByRole('switch', { name: 'Bật tự động cập nhật trạng thái hồ sơ' }))
    expect(screen.getByRole('textbox', { name: /Nội dung email/ })).toBeDisabled()
    expect(toggle).toHaveTextContent('Đang tắt')
    await user.click(toggle)
    expect(screen.queryByRole('textbox', { name: /Nội dung email/ })).not.toBeInTheDocument()
  })

  it('lists each section item with its state on wide screens', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation((media) => ({ matches: true, media, addEventListener() {}, removeEventListener() {} }))
    renderWithForm(<JobFormProgress />, { title: 'Kỹ sư' })
    expect(screen.getByText('Tiêu đề tin').nextSibling).toHaveTextContent('đã điền')
    expect(screen.getByText('Hạn nhận hồ sơ').nextSibling).toHaveTextContent('chưa điền')
    matchMedia.mockRestore()
  })

  it('counts completed items per section and marks sections with errors', async () => {
    renderWithForm(<JobFormProgress />, { title: 'Kỹ sư', work_types: ['onsite'] })
    const progress = screen.getByRole('navigation', { name: 'Tiến độ tạo tin' })
    expect(within(progress).getByRole('button', { name: 'Thông tin chung 2/6' })).toBeInTheDocument()
    act(() => latestForm.current.setError('deadline', { message: 'Sai' }))
    await waitFor(() => expect(within(progress).getByRole('button', { name: /Thông tin nhận hồ sơ/ })).toHaveClass('text-danger'))
  })
})
