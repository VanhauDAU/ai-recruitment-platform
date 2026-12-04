import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { getEmailDeliveryOverview } from '@/entities/system/email-delivery'
import { withQueryClient } from '@/test/render-with-query-client'
import EmailDeliveryOverview from './EmailDeliveryOverview'

vi.mock('recharts', async (importOriginal) => ({
  ...(await importOriginal()),
  ResponsiveContainer: ({ children }) => <div style={{ width: 600, height: 300 }}>{children}</div>,
}))
vi.mock('@/entities/system/email-delivery', async (importOriginal) => ({ ...(await importOriginal()), getEmailDeliveryOverview: vi.fn() }))

const days = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
  .map((date) => ({ date, sent: 5, skipped: 0, deferred: 0, failed: 0 }))
const overview = {
  budget: 100,
  sent_24h: 72,
  last_24h: { sent: 72, skipped: 3, deferred: 6, failed: 1 },
  limits: { transactional: 90, bulk: 60 },
  provider_paused: false,
  days,
  kinds: [
    { kind: 'interview_decision_reminder', label: 'Nhắc kết quả phỏng vấn', priority: 'bulk', total: 40, sent: 34, deferred: 6, skipped: 0, failed: 0 },
    { kind: 'interview_calendar', label: 'Lịch phỏng vấn', priority: 'transactional', total: 3, sent: 2, deferred: 0, skipped: 0, failed: 1 },
  ],
  recent_problems: [
    { id: 2, kind: 'interview_calendar', label: 'Lịch phỏng vấn', priority: 'transactional', status: 'failed', recipient_domain: 'gmail.com', error: 'provider_quota: 550 daily email sending quota', created_at: '2026-12-04T12:00:00Z' },
    { id: 1, kind: 'interview_decision_reminder', label: 'Nhắc kết quả phỏng vấn', priority: 'bulk', status: 'deferred', recipient_domain: 'gmail.com', error: 'daily_budget', created_at: '2026-12-04T11:00:00Z' },
  ],
}

describe('EmailDeliveryOverview', () => {
  it('shows the 24-hour budget, per-kind counts and the latest problems with readable reasons', async () => {
    getEmailDeliveryOverview.mockResolvedValue(overview)

    render(withQueryClient(<EmailDeliveryOverview />))

    const budget = (await screen.findByText('Hôm nay (24 giờ qua)')).closest('.ed-card')
    expect(budget).toHaveTextContent('72/100')
    expect(budget).toHaveTextContent('Hoãn email hàng loạt từ 60, email giao dịch từ 90')
    expect(within(budget).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '72')
    expect(screen.getByText('Lỗi (24 giờ)').closest('.ed-card')).toHaveTextContent('1')
    expect(screen.getAllByText('Nhắc kết quả phỏng vấn').length).toBeGreaterThan(0)
    expect(screen.getByText('Đạt ngưỡng ngân sách ngày')).toBeInTheDocument()
    expect(screen.getByText('provider_quota: 550 daily email sending quota')).toBeInTheDocument()
    expect(screen.queryByText(/tạm hoãn 1 giờ/)).not.toBeInTheDocument()
  })

  it('warns when the provider quota is used up and handles an unlimited budget', async () => {
    getEmailDeliveryOverview.mockResolvedValue({
      ...overview,
      budget: 0,
      limits: { transactional: null, bulk: null },
      provider_paused: true,
      kinds: [],
      recent_problems: [],
    })

    render(withQueryClient(<EmailDeliveryOverview />))

    expect(await screen.findByText(/tạm hoãn 1 giờ/)).toBeInTheDocument()
    expect(screen.getByText('Hôm nay (24 giờ qua)').closest('.ed-card')).toHaveTextContent('72/không giới hạn')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByText('Không có lỗi hay email bị hoãn trong 7 ngày.')).toBeInTheDocument()
  })
})
