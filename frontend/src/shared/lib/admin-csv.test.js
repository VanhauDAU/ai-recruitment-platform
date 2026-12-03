import { describe, expect, it } from 'vitest'
import { escapeCsvCell, exportFilename, serializeCsv, tableCellText } from './admin-csv'

describe('admin CSV helpers', () => {
  it('escapes quotes and keeps every cell structurally safe', () => {
    expect(escapeCsvCell('Nguyễn "An"\nAdmin')).toBe('"Nguyễn ""An""\nAdmin"')
    expect(escapeCsvCell(null)).toBe('""')
    expect(escapeCsvCell(true)).toBe('"Có"')
  })

  it('neutralizes spreadsheet formulas from untrusted admin data', () => {
    expect(escapeCsvCell('=HYPERLINK("https://invalid")')).toBe(
      '"\'=HYPERLINK(""https://invalid"")"',
    )
    expect(escapeCsvCell('-1+2')).toBe('"\'-1+2"')
    expect(escapeCsvCell(-12)).toBe('"-12"')
  })

  it('serializes selected columns with a UTF-8 BOM and CRLF rows', () => {
    const csv = serializeCsv(
      [{ email: 'a@example.com', tags: ['mới', 'ưu tiên'] }],
      [
        { key: 'email', label: 'Email' },
        { label: 'Nhãn', value: (row) => row.tags },
      ],
    )

    expect(csv).toBe('\uFEFF"Email","Nhãn"\r\n"a@example.com","mới | ưu tiên"')
  })

  it('opens with the ProCV preamble and a blank line before the header row', () => {
    const csv = serializeCsv([{ name: 'An' }], [{ key: 'name', label: 'Tên' }], { preamble: ['ProCV · procv.site', 'Kho ứng viên'] })
    expect(csv).toBe('\uFEFF"ProCV · procv.site"\r\n"Kho ứng viên"\r\n\r\n"Tên"\r\n"An"')
  })

  it('formats API dates for people and stamps the file name with the export day', () => {
    expect(tableCellText('2026-12-04T09:05:00')).toBe('04/12/2026 09:05')
    expect(tableCellText('2026-12-04')).toBe('04/12/2026')
    expect(tableCellText(['a', null, '', 'b'])).toBe('a | b')
    expect(exportFilename('Tin tuyển dụng trang 2', new Date(2026, 11, 4))).toBe('Tin-tuyen-dung-trang-2-2026-12-04')
  })
})
