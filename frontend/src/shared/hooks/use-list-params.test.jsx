import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useListParams } from './use-list-params'

function setup(url) {
  const wrapper = ({ children }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  return renderHook(() => ({ list: useListParams({ keys: ['status', 'q', 'ordering'] }), location: useLocation() }), { wrapper })
}

afterEach(() => vi.useRealTimers())

describe('useListParams', () => {
  it('reads filters and page from the URL and builds API params', () => {
    const { result } = setup('/jobs?status=active&ordering=-created_at&page=3')
    expect(result.current.list.page).toBe(3)
    expect(result.current.list.params).toEqual({ page: 3, status: 'active', ordering: '-created_at' })
    expect(result.current.list.hasFilters).toBe(true)
  })

  it('resets the page when a filter changes and keeps ordering on clear', () => {
    const { result } = setup('/jobs?status=active&ordering=title&page=2')
    act(() => result.current.list.set({ status: 'draft' }))
    expect(result.current.location.search).toBe('?status=draft&ordering=title')
    act(() => result.current.list.clear())
    expect(result.current.location.search).toBe('?ordering=title')
  })

  it('writes the search box to the URL after the debounce', () => {
    vi.useFakeTimers()
    const { result } = setup('/jobs')
    act(() => result.current.list.setSearch('react '))
    expect(result.current.list.search).toBe('react ')
    expect(result.current.location.search).toBe('')
    act(() => vi.advanceTimersByTime(400))
    expect(result.current.location.search).toBe('?q=react')
  })
})
