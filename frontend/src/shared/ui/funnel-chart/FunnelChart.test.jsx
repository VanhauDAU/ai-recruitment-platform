import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import FunnelChart from './FunnelChart'

const stages = [
  { key: 'submitted', label: 'Nộp hồ sơ', value: 200, tone: 'neutral' },
  { key: 'viewed', label: 'Đã xem', value: 150, tone: 'violet' },
  { key: 'hired', label: 'Trúng tuyển', value: 0, tone: 'success' },
]

describe('FunnelChart', () => {
  it('lists every stage with its count and share of the first stage', () => {
    const { container } = render(<FunnelChart stages={stages} label="Phễu" />)

    const items = within(screen.getByRole('list', { name: 'Phễu' })).getAllByRole('listitem')
    expect(items.map((item) => item.firstChild.textContent)).toEqual(['Nộp hồ sơ: 200', 'Đã xem: 150', 'Trúng tuyển: 0'])
    expect(items[0].querySelector('small')).toBeNull()
    expect(within(items[1]).getByText('75%')).toBeInTheDocument()
    expect(within(items[2]).getByText('0%')).toBeInTheDocument()
    expect(container.querySelectorAll('.ds-funnel__layer')).toHaveLength(3)
  })

  it('hides shares when the first stage is empty and compacts very large counts', () => {
    const { container } = render(
      <FunnelChart label="Phễu" stages={[{ key: 'a', label: 'A', value: 0 }, { key: 'b', label: 'B', value: 0 }]} />,
    )
    expect(container.querySelector('small')).toBeNull()

    const { container: large } = render(<FunnelChart label="Lớn" stages={[{ key: 'a', label: 'A', value: 1_250_000 }]} />)
    expect(large.querySelector('.ds-funnel__count').textContent).not.toContain('1.250.000')
  })
})
