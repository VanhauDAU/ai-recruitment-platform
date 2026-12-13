import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import InlineText from './InlineText'
import FormatToolbar from './FormatToolbar'

function placeCaretAtEnd(element) {
  const range = globalThis.document.createRange()
  range.selectNodeContents(element)
  range.collapse(false)
  const selection = globalThis.getSelection()
  selection.removeAllRanges()
  selection.addRange(range)
}

describe('InlineText', () => {
  it('does not replace focused editable DOM or reset the caret during an unrelated render', () => {
    const onCommit = vi.fn()
    const { rerender } = render(<InlineText value="CV ban đầu" ariaLabel="Tên CV" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Tên CV' })

    fireEvent.focus(input)
    input.textContent = 'CV đang nhập'
    placeCaretAtEnd(input)
    fireEvent.input(input)
    rerender(<InlineText value="CV ban đầu" ariaLabel="Tên CV" onCommit={onCommit} className="text-slate-800" />)

    expect(input).toHaveTextContent('CV đang nhập')
    expect(globalThis.getSelection().anchorNode === input || input.contains(globalThis.getSelection().anchorNode)).toBe(true)
    expect(globalThis.getSelection().anchorOffset).toBeGreaterThan(0)
  })

  it('keeps a trailing space and the caret when its own trimmed commit comes back while typing', () => {
    vi.useFakeTimers()
    const onCommit = vi.fn()
    const { rerender } = render(<InlineText value="Nguyễn" ariaLabel="Họ tên" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Họ tên' })

    fireEvent.focus(input)
    input.textContent = 'Nguyễn Văn '
    placeCaretAtEnd(input)
    fireEvent.input(input)
    vi.advanceTimersByTime(400)
    expect(onCommit).toHaveBeenLastCalledWith('Nguyễn Văn')
    rerender(<InlineText value="Nguyễn Văn" ariaLabel="Họ tên" onCommit={onCommit} />)

    expect(input.textContent).toBe('Nguyễn Văn ')
    const beforeCaret = globalThis.document.createRange()
    beforeCaret.selectNodeContents(input)
    beforeCaret.setEnd(globalThis.getSelection().anchorNode, globalThis.getSelection().anchorOffset)
    expect(beforeCaret.toString()).toBe('Nguyễn Văn ')
    vi.useRealTimers()
  })

  it('shows the normalized value once the field loses focus', () => {
    const { rerender } = render(<InlineText value="" ariaLabel="Website" onCommit={vi.fn()} />)
    const input = screen.getByRole('textbox', { name: 'Website' })

    fireEvent.focus(input)
    input.textContent = 'procv.site'
    fireEvent.input(input)
    fireEvent.blur(input)
    rerender(<InlineText value="https://procv.site" ariaLabel="Website" onCommit={vi.fn()} />)

    expect(input).toHaveTextContent('https://procv.site')
  })

  it('accepts an external value after the field loses focus', () => {
    const { rerender } = render(<InlineText value="CV cũ" ariaLabel="Tên CV" onCommit={vi.fn()} />)
    const input = screen.getByRole('textbox', { name: 'Tên CV' })

    fireEvent.focus(input)
    fireEvent.blur(input)
    rerender(<InlineText value="CV mới" ariaLabel="Tên CV" onCommit={vi.fn()} />)

    expect(input).toHaveTextContent('CV mới')
  })

  it('drives the docked formatting toolbar and commits field-level marks', () => {
    const onMarksChange = vi.fn()
    render(<><FormatToolbar /><InlineText value="Bằng cấp" ariaLabel="Bằng cấp" onCommit={vi.fn()} onMarksChange={onMarksChange} /></>)
    const input = screen.getByRole('textbox', { name: 'Bằng cấp' })
    expect(screen.getByRole('button', { name: 'In đậm (Ctrl+B)' })).toBeDisabled()

    fireEvent.focus(input)
    fireEvent.click(screen.getByRole('button', { name: 'In đậm (Ctrl+B)' }))

    expect(onMarksChange).toHaveBeenCalledWith({ bold: true })
  })

  it('commits on Enter instead of inserting a line break', () => {
    const onCommit = vi.fn()
    render(<InlineText value="Cũ" ariaLabel="Chức danh" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Chức danh' })

    fireEvent.focus(input)
    input.textContent = 'Mới'
    fireEvent.input(input)
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onCommit).toHaveBeenCalledWith('Mới')
  })

  it('keeps the pending commit when the parent re-renders with a new callback', () => {
    vi.useFakeTimers()
    const onCommit = vi.fn()
    const { rerender } = render(<InlineText value="A" ariaLabel="Ô" onCommit={(value) => onCommit(value)} />)
    const input = screen.getByRole('textbox', { name: 'Ô' })

    fireEvent.focus(input)
    input.textContent = 'AB'
    fireEvent.input(input)
    rerender(<InlineText value="A" ariaLabel="Ô" onCommit={(value) => onCommit(value)} />)
    vi.advanceTimersByTime(450)
    vi.useRealTimers()

    expect(onCommit).toHaveBeenCalledWith('AB')
  })

  it('shows an undone value while focused once the typed text was committed', () => {
    const { rerender } = render(<InlineText value="Sau" ariaLabel="Ô" onCommit={vi.fn()} />)
    const input = screen.getByRole('textbox', { name: 'Ô' })

    fireEvent.focus(input)
    rerender(<InlineText value="Trước" ariaLabel="Ô" onCommit={vi.fn()} />)

    expect(input).toHaveTextContent('Trước')
  })

  it('aligns the whole short field and drops the default left alignment', () => {
    const onMarksChange = vi.fn()
    const { rerender } = render(<><FormatToolbar /><InlineText value="Tên" ariaLabel="Ô" onCommit={vi.fn()} marks={{}} onMarksChange={onMarksChange} /></>)
    fireEvent.focus(screen.getByRole('textbox', { name: 'Ô' }))
    fireEvent.click(screen.getByRole('button', { name: 'Căn phải' }))
    expect(onMarksChange).toHaveBeenLastCalledWith({ align: 'right' })

    rerender(<><FormatToolbar /><InlineText value="Tên" ariaLabel="Ô" onCommit={vi.fn()} marks={{ align: 'right' }} onMarksChange={onMarksChange} /></>)
    expect(screen.getByRole('textbox', { name: 'Ô' })).toHaveStyle({ textAlign: 'right' })
    fireEvent.click(screen.getByRole('button', { name: 'Căn trái' }))
    expect(onMarksChange).toHaveBeenLastCalledWith({ align: null })
  })
})
