import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router'
import { EmailVerificationBanner, LoginPromptProvider } from '@/features/common/account/auth'
import { SavedJobsProvider } from '@/features/main/job/saved-jobs'
import { JobComparisonDock, JobComparisonProvider } from '@/features/main/job/compare-jobs'
import { CampaignRefCapture } from '@/features/main/job/track-campaign-ref'
import { FeedbackLauncher } from '@/features/main/account/submit-feedback'
import { ANNOUNCEMENT_SURFACES } from '@/entities/content/announcement'
import { AnnouncementStrip } from '@/widgets/common/announcement-strip'
import { FloatingActions } from '@/widgets/main/floating-actions'
import { Footer } from '@/widgets/main/footer'
import { JobPreferencesReminder } from '@/widgets/main/job-preferences-reminder'
import { Header, MobileTabBar } from '@/widgets/main/header'
import { PopularSearches } from '@/widgets/main/popular-searches'
import { LoadingState } from '@/shared/ui/core'

export default function MainLayout() {
  const { pathname } = useLocation()
  const isCvRoute = /^\/cv\/[^/]+\/chinh-sua\/?$/.test(pathname)
  const isCvViewer = /^\/cv\/[^/]+\/xem\/?$/.test(pathname) || pathname.startsWith('/cv/chia-se/')

  if (isCvViewer) return <Suspense fallback={<LoadingState fill delay={150} />}><Outlet /></Suspense>

  if (isCvRoute) {
    return (
      <JobComparisonProvider>
        <SavedJobsProvider>
          <LoginPromptProvider>
            <div className="flex h-dvh flex-col overflow-clip bg-gray-50">
              {/* Trình sửa CV trên điện thoại dùng toàn màn hình; thanh hành động CV có nút quay lại. */}
              <div className="hidden shrink-0 lg:block"><Header editorMode /></div>
              <AnnouncementStrip
                surface={ANNOUNCEMENT_SURFACES.CANDIDATE}
                path={pathname}
                verificationPath="/tai-khoan/xac-thuc-email"
                stickyOffset="4rem"
              />
              <main className="min-h-0 flex-1">
                <Suspense fallback={<LoadingState fill delay={150} />}><Outlet /></Suspense>
              </main>
              <FeedbackLauncher placement="editor" />
            </div>
          </LoginPromptProvider>
        </SavedJobsProvider>
      </JobComparisonProvider>
    )
  }

  return (
    <JobComparisonProvider>
      <SavedJobsProvider>
        <CampaignRefCapture />
        <LoginPromptProvider>
          <div className="min-h-screen flex flex-col bg-gray-50">
            <Header />
            <AnnouncementStrip
              surface={ANNOUNCEMENT_SURFACES.CANDIDATE}
              path={pathname}
              verificationPath="/tai-khoan/xac-thuc-email"
              stickyOffset="4rem"
              legacy={(
                <>
                  <EmailVerificationBanner verificationPath="/tai-khoan/xac-thuc-email" />
                  <JobPreferencesReminder />
                </>
              )}
            />
            <main className="flex-1 min-h-screen">
              <Suspense fallback={<LoadingState fill delay={150} />}><Outlet /></Suspense>
            </main>
            <PopularSearches />
            <Footer />
            <JobComparisonDock />
            <FloatingActions />
            <FeedbackLauncher mascot={pathname !== '/'} />
            <MobileTabBar />
          </div>
        </LoginPromptProvider>
      </SavedJobsProvider>
    </JobComparisonProvider>
  )
}
