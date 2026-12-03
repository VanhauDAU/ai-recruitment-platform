import { waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { printTable } from './print-table'

describe('printTable', () => {
  afterEach(() => document.querySelectorAll('iframe').forEach((frame) => frame.remove()))

  it('prints a standalone ProCV document with the page title, row count and escaped cells', async () => {
    const print = vi.fn()
    const append = document.body.append.bind(document.body)
    vi.spyOn(document.body, 'append').mockImplementationOnce((frame) => {
      append(frame)
      frame.contentWindow.print = print
      frame.contentWindow.focus = vi.fn()
    })
    document.title = 'Tin tuyển dụng | ProCV cho Nhà tuyển dụng'

    const printed = printTable({
      rows: [{ title: '<Kỹ sư> & "QA"', views: 12, closed_at: null }],
      columns: [{ key: 'title', label: 'Tin' }, { key: 'views', label: 'Lượt xem' }, { key: 'closed_at', label: 'Đóng lúc' }],
    })

    expect(printed).toBe(true)
    await waitFor(() => expect(print).toHaveBeenCalledOnce(), { timeout: 3000 })
    const doc = document.querySelector('iframe').contentDocument
    expect(doc.querySelector('.brandbar img')).toHaveAttribute('alt', 'ProCV')
    expect(doc.querySelector('.brandbar .site').textContent).toBe(window.location.host)
    expect(doc.querySelector('style').textContent).toContain(`"Xuất từ ProCV · ${window.location.host}"`)
    expect(doc.querySelector('h1').textContent).toBe('Tin tuyển dụng')
    expect(doc.querySelector('.meta').textContent).toMatch(/^1 dòng · In lúc /)
    expect([...doc.querySelectorAll('th')].map((cell) => cell.textContent)).toEqual(['Tin', 'Lượt xem', 'Đóng lúc'])
    const cells = doc.querySelectorAll('td')
    expect(cells[0].textContent).toBe('<Kỹ sư> & "QA"')
    expect(cells[0].children).toHaveLength(0)
    expect(cells[1]).toHaveClass('num')
    expect(cells[2]).toHaveTextContent('—')
  })

  it('does nothing without rows', () => {
    expect(printTable({ rows: [], columns: [{ key: 'a', label: 'A' }] })).toBe(false)
    expect(document.querySelector('iframe')).toBeNull()
  })
})
