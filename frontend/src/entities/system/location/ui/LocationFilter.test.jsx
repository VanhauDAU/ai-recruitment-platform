import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import LocationFilter from './LocationFilter'

vi.mock('../api/location.api', () => ({
  getProvinces: vi.fn().mockResolvedValue([{ id: 1, name: 'Thành phố Hà Nội' }, { id: 2, name: 'Thành phố Đà Nẵng' }]),
  getWards: vi.fn().mockResolvedValue([{ id: 11, name: 'Phường Ba Đình' }, { id: 12, name: 'Phường Hoàn Kiếm' }]),
  getGeoWard: vi.fn(),
}))

function renderFilter(props) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><LocationFilter onChange={vi.fn()} {...props} /></QueryClientProvider>)
}

describe('LocationFilter', () => {
  it('applies a single ward, then labels the trigger by its province', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = renderFilter({ onChange })

    await user.click(screen.getByRole('button', { name: /địa điểm/i }))
    const dialog = await screen.findByRole('dialog')
    await user.click(await within(dialog).findByText('Thành phố Hà Nội'))
    // Bấm tỉnh chọn cả tỉnh; bỏ một phường còn lại đúng phường kia.
    await user.click(await within(dialog).findByText('Phường Ba Đình'))
    await user.click(within(dialog).getByRole('button', { name: /áp dụng/i }))
    expect(onChange).toHaveBeenCalledWith([12])

    rerender(<QueryClientProvider client={new QueryClient()}><LocationFilter value={[1]} onChange={onChange} /></QueryClientProvider>)
    await waitFor(() => expect(screen.getByRole('button', { name: /Hà Nội/ })).toBeInTheDocument())
  })

  it('clears the applied value from the trigger without opening the panel', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderFilter({ value: [1], onChange })
    await user.click(await screen.findByRole('button', { name: /xóa/i }))
    expect(onChange).toHaveBeenCalledWith([])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
