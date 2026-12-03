import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import CollectionTab from './CollectionTab'

vi.mock('@/entities/cv/cv-template', async () => ({
  ...(await vi.importActual('@/entities/cv/cv-template/api/cv-template.keys')),
  ...(await vi.importActual('@/entities/cv/cv-template/api/cv-template-admin.keys')),
  adminCvCategories: { list: vi.fn() },
  adminCvColors: {
    list: vi.fn(async () => [
      { public_id: 'c1', name: 'Xanh', hex_code: '#00A66A', template_count: 3, is_active: true },
      { public_id: 'c2', name: 'Đỏ', hex_code: '#D32F2F', template_count: 0, is_active: false },
      { public_id: 'c3', name: 'Cam', hex_code: '#F57C00', template_count: 7, is_active: true },
    ]),
  },
}))

const names = (table) => within(table).getAllByRole('row').slice(1).map((row) => row.querySelector('[data-card="title"]').textContent)

describe('CollectionTab', () => {
  it('sorts every data column of the full catalogue from its header', async () => {
    render(withQueryClient(<CollectionTab kind="colors" />))
    await screen.findByText('Cam')
    const table = screen.getByRole('table')
    expect(names(table)).toEqual(['Xanh', 'Đỏ', 'Cam'])

    const header = screen.getByRole('columnheader', { name: /Mẫu dùng/ })
    fireEvent.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    expect(names(table)).toEqual(['Đỏ', 'Xanh', 'Cam'])

    fireEvent.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'descending')
    expect(names(table)).toEqual(['Cam', 'Xanh', 'Đỏ'])
  })

  it('blocks deleting a color that templates still use', async () => {
    render(withQueryClient(<CollectionTab kind="colors" />))
    expect(await screen.findByRole('button', { name: 'Xóa Đỏ' })).toBeEnabled()
    expect(screen.getAllByRole('button', { name: 'Đang được mẫu CV dùng' })).toHaveLength(2)
  })
})
