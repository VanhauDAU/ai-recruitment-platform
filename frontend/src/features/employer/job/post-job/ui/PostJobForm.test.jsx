import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { useAppForm } from '@/shared/lib/forms'
import { withQueryClient } from '@/test/render-with-query-client'
import PostJobForm from './PostJobForm'

const toastModule = vi.hoisted(() => ({ toast: { warning: vi.fn() } }))

vi.mock('@/entities/job/job/api/job.api', async (importOriginal) => ({
  ...await importOriginal(),
  getJobBenefits: vi.fn().mockResolvedValue([]),
  getJobLanguages: vi.fn().mockResolvedValue([]),
  getSkills: vi.fn().mockResolvedValue([]),
}))
vi.mock('@/entities/system/location/api/location.api', () => ({ getProvinces: vi.fn().mockResolvedValue([]) }))
vi.mock('@/shared/lib/toast', () => toastModule)
vi.mock('./JobGeneralFields', async () => {
  const { FormField, Input } = await import('@/shared/ui/core')
  return {
    default: () => (
      <FormField name="title" label="Tiêu đề tin" rules={{ required: 'Nhập tiêu đề tin.' }}>
        <Input />
      </FormField>
    ),
  }
})
vi.mock('./ApplicationInfoFields', () => ({ default: () => null }))
vi.mock('./AutomaticApplicationStatusFields', () => ({ default: () => null }))
vi.mock('./CandidateExpectationFields', () => ({ default: () => null }))
vi.mock('./JobDescriptionFields', () => ({ default: () => null }))
vi.mock('./LiveJobFormPreview', () => ({ default: () => null }))
vi.mock('./JobFormProgress', () => ({ default: () => null }))

const STATEMENT = { version: '2026-11', text: 'Tôi cam kết nội dung đúng sự thật.' }

function Harness({ defaultValues = { title: 'Kỹ sư Backend' }, ...props }) {
  const form = useAppForm({ defaultValues })
  return <PostJobForm form={form} postingContext={{ job_postable: true, responsibility_statement: STATEMENT }} onSaveDraft={vi.fn()} {...props} />
}

function renderForm(props = {}) {
  const onPublish = vi.fn()
  const onSaveDraft = vi.fn()
  render(withQueryClient(<StrictMode><MemoryRouter><Harness onPublish={onPublish} onSaveDraft={onSaveDraft} {...props} /></MemoryRouter></StrictMode>))
  return { onPublish, onSaveDraft }
}

describe('PostJobForm', () => {
  it('applies the AI suggestion once as the new clean baseline', async () => {
    renderForm({ aiSuggestion: { title: 'Kỹ sư Backend AI' }, aiSuggestionKey: 'generation_1' })
    await waitFor(() => expect(screen.getByLabelText(/Tiêu đề tin/)).toHaveValue('Kỹ sư Backend AI'))
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument()
  })

  it('warns with the first error when client validation blocks publishing', async () => {
    const user = userEvent.setup()
    const { onPublish } = renderForm({ defaultValues: { title: '' }, isDraft: true, postingContext: { job_postable: true, responsibility_statement: STATEMENT } })
    await user.click(screen.getByRole('button', { name: /Đăng tin/ }))
    await waitFor(() => expect(toastModule.toast.warning).toHaveBeenCalledWith('Nhập tiêu đề tin.', expect.anything()))
    expect(onPublish).not.toHaveBeenCalled()
  })

  it('publishes a draft only after the recruiter accepts the commitment in force', async () => {
    const user = userEvent.setup()
    const { onPublish } = renderForm({ isDraft: true })
    await user.click(screen.getByRole('button', { name: /Đăng tin/ }))
    expect(await screen.findByText('Xác nhận cam kết trước khi đăng tin.')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: STATEMENT.text }))
    await user.click(screen.getByRole('button', { name: /Đăng tin/ }))
    await waitFor(() => expect(onPublish).toHaveBeenCalledWith(expect.objectContaining({ title: 'Kỹ sư Backend' }), '2026-11'))
    expect(onPublish.mock.calls[0][0]).not.toHaveProperty('responsibility_accepted')
  })

  it('shows unsaved changes and saves a draft without validating', async () => {
    const user = userEvent.setup()
    const { onSaveDraft } = renderForm({ defaultValues: { title: '' }, isDraft: true })
    await user.type(screen.getByLabelText(/Tiêu đề tin/), 'A')
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    expect(onSaveDraft).toHaveBeenCalledWith(expect.objectContaining({ title: 'A' }))
  })

  it('blocks publishing when the commitment text could not be loaded', () => {
    renderForm({ isDraft: true, postingContext: { job_postable: true } })
    expect(screen.getByRole('button', { name: /Đăng tin/ })).toBeDisabled()
  })
})
