import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SITE_SETTINGS, SiteSettingsContext } from '@/entities/system/site-settings'
import ApplicationCvPreview from './ApplicationCvPreview'

const api = vi.hoisted(() => ({ getApplicationCvFile: vi.fn(), requestApplicationCvExport: vi.fn() }))
vi.mock('@/entities/application/application', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/shared/lib/download-blob', () => ({ triggerBlobDownload: vi.fn() }))

function renderPreview(snapshot, { application = { job_title: 'Kỹ sư' } } = {}) {
  const settings = DEFAULT_SITE_SETTINGS
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SiteSettingsContext.Provider value={{ settings, loading: false, error: null, retry: () => {} }}>
        <MemoryRouter>
          <ApplicationCvPreview
            candidateName="Lê Văn Hậu"
            selectedApplication={application}
            selectedPublicId="app_1"
            snapshot={snapshot}
          />
        </MemoryRouter>
      </SiteSettingsContext.Provider>
    </QueryClientProvider>,
  )
}

describe('ApplicationCvPreview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getApplicationCvFile.mockResolvedValue(new Blob(['%PDF'], { type: 'application/pdf' }))
  })

  it('shows and downloads the file itself when the candidate applied with an uploaded CV', async () => {
    const user = userEvent.setup()
    renderPreview({ submitted_cv_title: 'cv.pdf', submitted_cv_source: 'imported', cv: { has_source_file: true } })

    // Panel mang tên tệp; tệp gốc vẽ bằng pdf.js trong khung cùng tên, có thanh thu phóng riêng.
    expect(screen.getAllByRole('region', { name: 'cv.pdf' })).toHaveLength(2)
    await waitFor(() => expect(api.getApplicationCvFile).toHaveBeenCalledWith('app_1'))
    expect(screen.queryByRole('group', { name: 'Thu phóng CV' })).toBeNull()
    expect(screen.getByText('CV tải lên · Tệp CV ứng viên đã nộp')).toBeInTheDocument()
    // Người nhận link xem đúng tệp gốc nên mời đánh giá được cả khi không có hồ sơ trích xuất.
    expect(screen.getByRole('button', { name: /Mời đánh giá/ })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: /Tải PDF/ }))

    await waitFor(() => expect(api.getApplicationCvFile).toHaveBeenCalledWith('app_1', { download: true }))
    expect(api.requestApplicationCvExport).not.toHaveBeenCalled()
  })

  it('reads only for an interviewer: no download or invite, profile toggle when the candidate opted in to AI', () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ApplicationCvPreview
          readOnly
          candidateName="Lê Văn Hậu"
          selectedPublicId="app_1"
          snapshot={{ submitted_cv_title: 'cv.pdf', allow_ai_analysis: true, cv: { has_source_file: true } }}
        />
      </QueryClientProvider>,
    )

    expect(screen.queryByRole('button', { name: /Tải PDF/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Mời đánh giá/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Hồ sơ trích xuất' })).toBeInTheDocument()
  })
})
