import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider } from 'react-hook-form'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { useAppForm } from '@/shared/lib/forms'
import {
  Alert, Button, Checkbox, Combobox, ConfirmDialog, Field, FormField, Input, LinkButton, QueryState, Select, Segmented,
} from './index'
import { pageWindow } from './pagination'

describe('Button', () => {
  it('locks while loading and marks itself busy', () => {
    render(<Button loading onClick={vi.fn()}>Lưu</Button>)
    const button = screen.getByRole('button', { name: 'Lưu' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('renders external links safely and internal links as router links', () => {
    render(
      <MemoryRouter>
        <LinkButton href="https://procv.site">Xem tin</LinkButton>
        <LinkButton to="/tin">Danh sách</LinkButton>
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Xem tin' })).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByRole('link', { name: 'Danh sách' })).toHaveAttribute('href', '/tin')
  })
})

describe('Field', () => {
  it('wires the label, description and error onto the control', () => {
    render(<Field label="Email" description="Nhận hồ sơ" error="Sai email"><Input /></Field>)
    const input = screen.getByLabelText('Email')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Sai email')
  })

  it('validates through react-hook-form rules', async () => {
    const user = userEvent.setup()
    function Form() {
      const form = useAppForm({ defaultValues: { title: '' } })
      return (
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(() => {})}>
            <FormField name="title" label="Vị trí" rules={{ required: 'Nhập vị trí' }}><Input /></FormField>
            <button type="submit">Gửi</button>
          </form>
        </FormProvider>
      )
    }
    render(<Form />)
    await user.click(screen.getByRole('button', { name: 'Gửi' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Nhập vị trí')
    await user.type(screen.getByLabelText(/Vị trí/), 'Kế toán')
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})

describe('choices', () => {
  it('selects an option from Select and reports the raw value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Select aria-label="Thành phố" value="" onChange={onChange} options={[{ value: 'hn', label: 'Hà Nội' }, { value: 'dn', label: 'Đà Nẵng' }]} />)
    await user.click(screen.getByRole('combobox', { name: 'Thành phố' }))
    await user.click(await screen.findByRole('option', { name: 'Đà Nẵng' }))
    expect(onChange).toHaveBeenCalledWith('dn')
  })

  it('filters Combobox options without accents', async () => {
    const user = userEvent.setup()
    render(<Combobox aria-label="Nơi làm việc" value="" onChange={vi.fn()} options={[{ value: 'hn', label: 'Hà Nội' }, { value: 'hp', label: 'Hải Phòng' }]} />)
    await user.type(screen.getByRole('combobox', { name: 'Nơi làm việc' }), 'ha noi')
    expect(await screen.findByRole('option', { name: 'Hà Nội' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Hải Phòng' })).not.toBeInTheDocument()
  })

  it('keeps Segmented on a value when the active item is pressed again', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Segmented value="list" onChange={onChange} options={[{ value: 'list', label: 'Danh sách' }, { value: 'month', label: 'Tháng' }]} />)
    await user.click(screen.getByRole('button', { name: 'Danh sách' }))
    expect(onChange).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Tháng' }))
    expect(onChange).toHaveBeenCalledWith('month')
  })

  it('reports Checkbox changes as booleans', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Checkbox checked={false} onChange={onChange}>Đồng ý</Checkbox>)
    await user.click(screen.getByRole('checkbox', { name: 'Đồng ý' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })
})

describe('ConfirmDialog', () => {
  it('locks while confirming and closes only after success', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    let finish
    const onConfirm = vi.fn(() => new Promise((resolve) => { finish = resolve }))
    render(<ConfirmDialog open title="Xóa tin?" confirmLabel="Xóa" danger onConfirm={onConfirm} onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Xóa' }))
    expect(screen.getByRole('button', { name: 'Đóng' })).toBeDisabled()
    finish()
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('stays open when the action fails', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<ConfirmDialog open title="Xóa tin?" confirmLabel="Xóa" onConfirm={() => Promise.reject(new Error('x'))} onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Xóa' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xóa' })).toBeEnabled())
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('QueryState', () => {
  it('shows loading, error with retry, empty and data', async () => {
    const user = userEvent.setup()
    const refetch = vi.fn()
    const { rerender } = render(<QueryState query={{ isPending: true }}>{() => 'Có dữ liệu'}</QueryState>)
    expect(screen.getByRole('status')).toBeInTheDocument()
    rerender(<QueryState query={{ isError: true, refetch }}>{() => 'Có dữ liệu'}</QueryState>)
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(refetch).toHaveBeenCalled()
    rerender(<QueryState query={{ data: { results: [] } }} empty={<p>Trống</p>}>{() => 'Có dữ liệu'}</QueryState>)
    expect(screen.getByText('Trống')).toBeInTheDocument()
    rerender(<QueryState query={{ data: [1] }}>{(data) => `Có ${data.length}`}</QueryState>)
    expect(screen.getByText('Có 1')).toBeInTheDocument()
  })
})

describe('Alert', () => {
  it('announces danger as an alert and others as status', () => {
    render(<><Alert tone="danger" title="Lỗi" /><Alert tone="info" title="Tin" /></>)
    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi')
    expect(screen.getByRole('status')).toHaveTextContent('Tin')
  })
})

describe('pageWindow', () => {
  it('keeps first, last and neighbours with gaps', () => {
    expect(pageWindow(1, 1)).toEqual([1])
    expect(pageWindow(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10])
    expect(pageWindow(2, 4)).toEqual([1, 2, 3, 4])
  })
})
