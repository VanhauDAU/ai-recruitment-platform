import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { SessionProvider } from '@/entities/account/session'
import { SiteSettingsProvider } from '@/entities/system/site-settings'
import { ConsentProvider } from '@/entities/system/consent'
import AppToast from '@/shared/ui/toast/AppToast'

const ToastSoundEffect = lazy(() => import('@/shared/ui/toast/ToastSoundEffect'))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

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
