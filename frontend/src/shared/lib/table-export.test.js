import { beforeEach, describe, expect, it, vi } from 'vitest'
import { columnKind, downloadTableXlsx, exportFilename, tableCellText, tableExportPayload } from './table-export'

const mocks = vi.hoisted(() => ({ post: vi.fn(), triggerBlobDownload: vi.fn() }))
vi.mock('@/shared/api/client', () => ({ default: { post: mocks.post } }))
vi.mock('@/shared/lib/download-blob', () => ({ triggerBlobDownload: mocks.triggerBlobDownload }))

describe('table export helpers', () => {
  beforeEach(() => vi.clearAllMocks())

  it('formats API dates for print and stamps the file name with the export day', () => {
    expect(tableCellText('2026-12-04T09:05:00')).toBe('04/12/2026 09:05')
    expect(tableCellText('2026-12-04')).toBe('04/12/2026')
    expect(tableCellText(['a', null, '', 'b'])).toBe('a | b')
    expect(tableCellText(true)).toBe('Có')
    expect(exportFilename('Tin tuyển dụng trang 2', new Date(2026, 11, 4))).toBe('Tin-tuyen-dung-trang-2-2026-12-04')
  })

  it('infers Excel column kinds from the data unless the column declares one', () => {
    expect(columnKind({}, [3, null, 12])).toBe('int')
    expect(columnKind({}, [1.5, 2])).toBe('number')
    expect(columnKind({}, ['2026-12-04T09:05:00Z', null])).toBe('datetime')
    expect(columnKind({}, ['2026-12-04'])).toBe('date')
    expect(columnKind({}, ['3', 4])).toBe('text')
    expect(columnKind({ kind: 'money' }, [1000])).toBe('money')
  })

  it('sends typed cells in column order, flattening lists to text', () => {
    const payload = tableExportPayload({
      title: 'Kho ứng viên',
      scope: 'Trang 1',
      rows: [{ email: 'a@example.com', tags: ['mới', 'ưu tiên'], count: 2, at: '' }],
      columns: [
        { key: 'email', label: 'Email' },
        { label: 'Nhãn', value: (row) => row.tags },
        { key: 'count', label: 'Hồ sơ' },
        { key: 'at', label: 'Lúc' },
      ],
    })

    expect(payload).toEqual({
      title: 'Kho ứng viên',
      scope: 'Trang 1',
      columns: [
        { label: 'Email', kind: 'text' },
        { label: 'Nhãn', kind: 'text' },
        { label: 'Hồ sơ', kind: 'int' },
        { label: 'Lúc', kind: 'text' },
      ],
      rows: [['a@example.com', 'mới | ưu tiên', 2, null]],
    })
  })

  it('posts to the portal endpoint and saves an .xlsx named after the list', async () => {
    const blob = new Blob(['x'])
    mocks.post.mockResolvedValue({ data: blob })

    const done = await downloadTableXlsx({ rows: [{ name: 'An' }], columns: [{ key: 'name', label: 'Tên' }], filename: 'kho-ung-vien', title: 'Kho' })

    expect(done).toBe(true)
    expect(mocks.post).toHaveBeenCalledWith(
      '/employer/dashboard/exports/table/',
      { title: 'Kho', columns: [{ label: 'Tên', kind: 'text' }], rows: [['An']] },
      { responseType: 'blob' },
    )
    expect(mocks.triggerBlobDownload.mock.calls[0][1]).toMatch(/^kho-ung-vien-\d{4}-\d{2}-\d{2}\.xlsx$/)
  })

  it('does nothing without rows', async () => {
    expect(await downloadTableXlsx({ rows: [], columns: [{ key: 'a', label: 'A' }] })).toBe(false)
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
