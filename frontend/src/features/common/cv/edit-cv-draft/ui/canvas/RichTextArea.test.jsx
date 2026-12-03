import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { richTextV2 } from '@/entities/cv/cv'
import RichTextArea from './RichTextArea'
import FormatToolbar from './FormatToolbar'

function renderWithToolbar(element) {
  return render(<><FormatToolbar />{element}</>)
}

function selectText(root, start, end) {
  const text = root.querySelector('span').firstChild
  const range = globalThis.document.createRange()
  range.setStart(text, start)
  range.setEnd(text, end)
  const selection = globalThis.getSelection()
  selection.removeAllRanges()
  selection.addRange(range)
}

describe('RichTextArea', () => {
  it('shows the active font and size of the selection in the docked toolbar', () => {
    renderWithToolbar(<RichTextArea value={{
      format: 'rich_text_v2',
      content: [{ type: 'paragraph', text: 'CV', runs: [{ text: 'CV', marks: { font_family: 'Inter', font_size_pt: 14, color: '#2255AA' } }] }],
    }} ariaLabel="Mô tả" onCommit={vi.fn()} />)
    const input = screen.getByRole('textbox', { name: 'Mô tả' })

    fireEvent.focus(input)
    selectText(input, 0, 2)
    fireEvent.mouseUp(input)

    expect(screen.getByRole('button', { name: 'Font chữ' })).toHaveTextContent('Inter')
    expect(screen.getByLabelText('Cỡ chữ')).toHaveValue('14')
  })

  it('formats the selected text once and retains the selection instead of duplicating editable content', () => {
    const onCommit = vi.fn()
    renderWithToolbar(<RichTextArea value={richTextV2('abcdef')} ariaLabel="Mô tả" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Mô tả' })

    fireEvent.focus(input)
    selectText(input, 1, 4)
    fireEvent.mouseUp(input)
    fireEvent.click(screen.getByRole('button', { name: 'In đậm (Ctrl+B)' }))

    expect(input).toHaveTextContent('abcdef')
    expect(input.querySelectorAll('span')).toHaveLength(3)
    expect(onCommit).toHaveBeenCalledWith(expect.objectContaining({
      content: [expect.objectContaining({ runs: [
        expect.objectContaining({ text: 'a' }),
        expect.objectContaining({ text: 'bcd', marks: { bold: true } }),
        expect.objectContaining({ text: 'ef' }),
      ] })],
    }))
  })

  it('keeps the last highlighted range when the toolbar click collapses the browser selection', () => {
    const onCommit = vi.fn()
    renderWithToolbar(<RichTextArea value={richTextV2('abcdef')} ariaLabel="Mô tả" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Mô tả' })

    fireEvent.focus(input)
    selectText(input, 1, 4)
    fireEvent.mouseUp(input)
    globalThis.getSelection().collapseToEnd()
    fireEvent.click(screen.getByRole('button', { name: 'In đậm (Ctrl+B)' }))

    expect(onCommit).toHaveBeenCalledWith(expect.objectContaining({
      content: [expect.objectContaining({ runs: expect.arrayContaining([
        expect.objectContaining({ text: 'bcd', marks: { bold: true } }),
      ]) })],
    }))
  })

  it('applies a typed font size to the remembered selection only when Enter is pressed', () => {
    const onCommit = vi.fn()
    renderWithToolbar(<RichTextArea value={richTextV2('abcdef')} ariaLabel="Mô tả" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Mô tả' })

    fireEvent.focus(input)
    selectText(input, 0, 3)
    fireEvent.mouseUp(input)
    const size = screen.getByLabelText('Cỡ chữ')
    fireEvent.change(size, { target: { value: '1' } })
    fireEvent.change(size, { target: { value: '14' } })
    expect(onCommit).not.toHaveBeenCalled()

    fireEvent.keyDown(size, { key: 'Enter' })
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit.mock.calls[0][0].content[0].runs).toEqual([
      expect.objectContaining({ text: 'abc', marks: { font_size_pt: 14 } }),
      expect.objectContaining({ text: 'def' }),
    ])
  })

  it('toggles bold on the selection with Ctrl+B', () => {
    const onCommit = vi.fn()
    renderWithToolbar(<RichTextArea value={richTextV2('abcdef')} ariaLabel="Mô tả" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Mô tả' })

    fireEvent.focus(input)
    selectText(input, 2, 4)
    fireEvent.keyDown(input, { key: 'b', ctrlKey: true })

    expect(onCommit.mock.calls[0][0].content[0].runs).toEqual(expect.arrayContaining([
      expect.objectContaining({ text: 'cd', marks: { bold: true } }),
    ]))
  })

  it('centers the paragraph holding the caret and keeps the alignment in the document', () => {
    const onCommit = vi.fn()
    renderWithToolbar(<RichTextArea value={richTextV2('abcdef')} ariaLabel="Mô tả" onCommit={onCommit} />)
    const input = screen.getByRole('textbox', { name: 'Mô tả' })

    fireEvent.focus(input)
    selectText(input, 2, 2)
    fireEvent.mouseUp(input)
    fireEvent.click(screen.getByRole('button', { name: 'Căn giữa' }))

    expect(onCommit.mock.calls.at(-1)[0].content[0]).toEqual(expect.objectContaining({ text: 'abcdef', align: 'center' }))
    expect(input.querySelector('[data-rich-block]')).toHaveStyle({ textAlign: 'center' })
    expect(screen.getByRole('button', { name: 'Căn giữa' })).toHaveAttribute('aria-pressed', 'true')
  })
})
