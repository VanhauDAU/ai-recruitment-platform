import { describe, expect, it } from 'vitest'
import { searchDestinations } from './search-destinations'

const destinations = [
  { key: 'dashboard', label: 'Tổng quan', breadcrumb: ['Tổng quan'] },
  { key: 'job-reports', label: 'Báo cáo tin', breadcrumb: ['Cần xử lý', 'Báo cáo tin'] },
  { key: 'company-reports', label: 'Báo cáo công ty', breadcrumb: ['Cần xử lý', 'Báo cáo công ty'] },
  { key: 'domain', label: 'Xác minh tên miền', breadcrumb: ['Cần xử lý', 'Xác minh tên miền'] },
  { key: 'companies', label: 'Công ty', breadcrumb: ['Doanh nghiệp', 'Công ty'] },
]
const labels = (query) => searchDestinations(destinations, query).map((item) => item.label)

describe('searchDestinations', () => {
  it('ignores Vietnamese accents and case', () => {
    expect(labels('TÊN MIỀN')).toEqual(['Xác minh tên miền'])
    expect(labels('ten mien')).toEqual(['Xác minh tên miền'])
  })

  it('matches words across the breadcrumb and ranks label prefixes first', () => {
    expect(labels('can xu ly bao cao')).toEqual(['Báo cáo tin', 'Báo cáo công ty'])
    expect(labels('cong ty')).toEqual(['Công ty', 'Báo cáo công ty'])
  })

  it('returns everything for an empty query and nothing for a miss', () => {
    expect(labels('  ')).toHaveLength(destinations.length)
    expect(labels('khong-ton-tai')).toEqual([])
  })
})
