import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { SessionProvider } from '@/entities/account/session'
import { SiteSettingsProvider } from '@/entities/system/site-settings'
import { ConsentProvider } from '@/entities/system/consent'
import AppToast from '@/shared/ui/toast/AppToast'

// Âm thanh toast không cần cho lần vẽ đầu: tải sau để JS khởi tạo nằm trong ngân sách.
const ToastSoundEffect = lazy(() => import('@/shared/ui/toast/ToastSoundEffect'))

// Server-state mặc định mô phỏng hành vi fetch tay hiện có: không refetch khi
// focus lại tab, retry 1 lần, dữ liệu tươi trong 30s để dedupe giữa các mount.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

// Điểm tập trung của provider tree. BrowserRouter ở App.jsx vì SessionProvider
// dùng navigation, còn mọi provider ứng dụng được giữ ở đây.
export default function AppProviders({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SiteSettingsProvider>
        <ConsentProvider>
          <AppToast />
          <Suspense fallback={null}><ToastSoundEffect /></Suspense>
          <SessionProvider>{children}</SessionProvider>
        </ConsentProvider>
      </SiteSettingsProvider>
    </QueryClientProvider>
  )
}
