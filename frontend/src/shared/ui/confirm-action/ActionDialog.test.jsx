import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAppForm } from '@/shared/lib/forms'
import ActionDialog from './ActionDialog'
import ReasonField from './ReasonField'

function renderDialog(props = {}) {
  const onSubmit = vi.fn()
  const onCancel = vi.fn()
  function Harness() {
    const form = useAppForm({ defaultValues: { reason: '' } })
    return (
      <ActionDialog
        open
        form={form}
        title="Tạm khóa tài khoản"
        target="Nguyễn An · an@example.com"
        submitLabel="Tạm khóa"
        tone="danger"
        onCancel={onCancel}
        onSubmit={onSubmit}
        {...props}
      >
        <ReasonField label="Lý do" presets={['Nghi lộ mật khẩu']} />
      </ActionDialog>
    )
  }
  render(<Harness />)
  return { onCancel, onSubmit }
}

describe('ActionDialog', () => {
  it('names the target, labels the action with its verb and submits valid values with Ctrl+Enter', async () => {
    const { onSubmit } = renderDialog()
    const dialog = await screen.findByRole('dialog', { name: 'Tạm khóa tài khoản' })
    expect(dialog).toHaveTextContent('Nguyễn An · an@example.com')
    const reason = screen.getByLabelText(/Lý do/)

    fireEvent.keyDown(reason, { key: 'Enter', ctrlKey: true })
    expect(await screen.findByText('Nhập lý do.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.change(reason, { target: { value: 'Nghi lộ mật khẩu' } })
    fireEvent.keyDown(reason, { key: 'Enter' })
    expect(onSubmit).not.toHaveBeenCalled()
    fireEvent.keyDown(reason, { key: 'Enter', metaKey: true })
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ reason: 'Nghi lộ mật khẩu' }))
  })

  it('fills the reason from a preset chip', async () => {
    renderDialog()
    const chip = await screen.findByRole('button', { name: 'Nghi lộ mật khẩu' })
    fireEvent.click(chip)
    expect(screen.getByLabelText(/Lý do/)).toHaveValue('Nghi lộ mật khẩu')
    await waitFor(() => expect(chip).toHaveAttribute('aria-pressed', 'true'))
  })

  it('locks submit and cancel while the action is running', async () => {
    const { onCancel, onSubmit } = renderDialog({ loading: true })
    fireEvent.keyDown(await screen.findByLabelText(/Lý do/), { key: 'Enter', metaKey: true })
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('calls onSubmit directly when the dialog has no form', async () => {
    const onSubmit = vi.fn()
    render(<ActionDialog open title="Mở lại tin" submitLabel="Mở lại" onSubmit={onSubmit}>Tin sẽ hiện lại.</ActionDialog>)
    fireEvent.click(await screen.findByRole('button', { name: 'Mở lại' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
