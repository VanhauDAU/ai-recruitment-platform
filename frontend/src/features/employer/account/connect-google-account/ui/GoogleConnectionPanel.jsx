import { ShieldCheck, Unlink } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { disconnectGoogle, googleConnectionKeys, startGoogleConnect, useGoogleConnection } from '@/entities/account/google-connection'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { mainSitePath } from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'
import { formatDayMonthYear } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, SkeletonText, StatusDot, TextLink } from '@/shared/ui/core'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import GoogleButton from '@/shared/ui/google/GoogleButton'
import BrandTile from '@/shared/ui/icons/BrandTile'

const CALLBACK_ALERTS = {
  connected: ['success', m.employer_account_google_result_connected],
  denied: ['warning', m.employer_account_google_result_denied],
  expired: ['warning', m.employer_account_google_result_expired],
  scope_missing: ['warning', m.employer_account_google_result_scope_missing],
  provider: ['danger', m.employer_account_google_result_provider],
}

export default function GoogleConnectionPanel() {
  const queryClient = useQueryClient()
  const { requestConfirmation, confirmationModal } = useConfirmAction()
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useGoogleConnection()
  const connect = useMutation({
    mutationFn: startGoogleConnect,
    onSuccess: (url) => window.location.assign(url),
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_google_connect_failed())),
  })
  const disconnect = useMutation({
    mutationFn: disconnectGoogle,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: googleConnectionKeys.status }),
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_google_disconnect_failed())),
  })
  const callback = CALLBACK_ALERTS[searchParams.get('google')]
  const clearCallback = () => setSearchParams((params) => {
    params.delete('google')
    return params
  }, { replace: true })
  const confirmDisconnect = () => requestConfirmation({
    title: m.employer_account_google_disconnect_title(),
    description: m.employer_account_google_disconnect_desc(),
    confirmText: m.employer_account_google_disconnect(),
    danger: true,
    onConfirm: () => disconnect.mutateAsync(),
  })

  if (query.isLoading) return <SkeletonText lines={3} />
  const google = query.data
  if (!google?.available) return null
  const expired = google.status === 'expired'

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h2 className="text-sm font-semibold text-fg">{m.employer_account_integrations_meeting()}</h2>
      {callback && <Alert tone={callback[0]} title={callback[1]()} onClose={clearCallback} />}
      <div role="region" aria-labelledby="google-meet-heading" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-3">
          <BrandTile brand="googlemeet" />
          <div className="flex min-w-48 flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-2">
              <h3 id="google-meet-heading" className="text-sm font-semibold text-fg">{m.employer_account_google_title()}</h3>
              {google.connected && (
                <StatusDot tone={expired ? 'warning' : 'success'}>
                  {expired ? m.employer_account_google_status_expired() : m.employer_account_google_status_connected()}
                </StatusDot>
              )}
            </span>
            <p className="break-all text-sm text-fg-muted">
              {google.connected
                ? m.employer_account_google_account({ email: google.email, date: formatDayMonthYear(google.connected_at) })
                : m.employer_account_google_intro()}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(!google.connected || expired) && (
              <GoogleButton loading={connect.isPending} onClick={() => connect.mutate()}>
                {expired ? m.employer_account_google_reconnect() : m.employer_account_google_connect()}
              </GoogleButton>
            )}
            {google.connected && (
              <Button size="sm" danger icon={<Unlink aria-hidden />} loading={disconnect.isPending} onClick={confirmDisconnect}>
                {m.employer_account_google_disconnect()}
              </Button>
            )}
          </div>
        </div>
        <p className="flex items-start gap-1.5 border-t border-line pt-3 text-xs leading-5 text-fg-subtle">
          <ShieldCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-success" />
          <span>
            {m.employer_account_google_scope()}{' '}
            <TextLink href={mainSitePath('/chinh-sach-bao-mat')} target="_blank" rel="noopener">{m.employer_account_google_privacy()}</TextLink>
          </span>
        </p>
      </div>
      {confirmationModal}
    </div>
  )
}
