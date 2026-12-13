import { describe, expect, it } from 'vitest'
import { isInsideRichTextBlock, replaceRichTextRange, richTextLength, sliceRichText } from './rich-text'

const doc = {
  format: 'rich_text_v2',
  content: [
    { type: 'paragraph', text: 'Xin chào Việt Nam', runs: [{ text: 'Xin chào ', marks: { bold: true } }, { text: 'Việt Nam' }] },
    { type: 'bullet', text: 'Một hai ba', runs: [{ text: 'Một hai ba' }] },
  ],
}
const plain = (value) => value.content.map((block) => block.text).join('\n')

describe('rich text ranges', () => {
  it('slices across blocks with the editor offset space and keeps marks', () => {
    expect(richTextLength(doc)).toBe(28)
    const head = sliceRichText(doc, 0, 4)
    expect(head.content[0].runs).toEqual([{ text: 'Xin ', marks: { bold: true } }])
    expect(plain(sliceRichText(doc, 9, 22))).toBe('Việt Nam\nMột ')
    expect(sliceRichText(doc, 18).content).toEqual([{ type: 'bullet', text: 'Một hai ba', runs: [{ text: 'Một hai ba' }] }])
    expect(isInsideRichTextBlock(doc, 22)).toBe(true)
    expect(isInsideRichTextBlock(doc, 18)).toBe(false)
  })

  it('merges an edited fragment back without splitting the paragraph it came from', () => {
    const edited = sliceRichText(doc, 9, 22)
    edited.content[0] = { type: 'paragraph', text: 'Hà Nội', runs: [{ text: 'Hà Nội' }] }
    const merged = replaceRichTextRange(doc, 9, 22, edited)
    expect(plain(merged)).toBe('Xin chào Hà Nội\nMột hai ba')
    expect(merged.content[1].type).toBe('bullet')
    expect(merged.content[0].runs[0]).toEqual({ text: 'Xin chào ', marks: { bold: true } })
  })

  it('round-trips an untouched fragment and drops a fragment the user emptied', () => {
    expect(plain(replaceRichTextRange(doc, 4, 22, sliceRichText(doc, 4, 22)))).toBe(plain(doc))
    expect(plain(replaceRichTextRange(doc, 18, undefined, { format: 'rich_text_v2', content: [] }))).toBe('Xin chào Việt Nam')
    expect(plain(replaceRichTextRange(doc, 4, 22, { format: 'rich_text_v2', content: [] }))).toBe('Xin hai ba')
  })
})
