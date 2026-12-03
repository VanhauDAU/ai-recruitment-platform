import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import CvTitleDialog from './CvTitleDialog'

const request = (overrides = {}) => ({
  suggestions: ['CV của Nguyễn An', 'CV Kỹ sư AI', 'CV Kỹ sư AI - Nguyễn An'],
  incompleteSections: [],
  onSubmit: vi.fn().mockResolvedValue(true),
  ...overrides,
})

describe('CvTitleDialog', () => {
  it('prefills the first suggestion and saves a picked one', async () => {
    const onClose = vi.fn()
    const current = request()
    render(<CvTitleDialog request={current} onClose={onClose} />)
    const input = screen.getByLabelText('Tên CV của bạn')
    expect(input).toHaveValue('CV của Nguyễn An')
    expect(screen.getByText('16/120')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'CV Kỹ sư AI - Nguyễn An' }))
    expect(input).toHaveValue('CV Kỹ sư AI - Nguyễn An')
    expect(screen.getByRole('button', { name: 'CV Kỹ sư AI - Nguyễn An' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(/mục còn trống/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Lưu CV' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(current.onSubmit).toHaveBeenCalledWith('CV Kỹ sư AI - Nguyễn An')
  })

  it('keeps the dialog open when saving fails', async () => {
    const onClose = vi.fn()
    const current = request({ onSubmit: vi.fn().mockResolvedValue(false) })
    render(<CvTitleDialog request={current} onClose={onClose} />)
    fireEvent.submit(screen.getByLabelText('Tên CV của bạn').closest('form'))
    await waitFor(() => expect(current.onSubmit).toHaveBeenCalledWith('CV của Nguyễn An'))
    expect(onClose).not.toHaveBeenCalled()
  })
})
