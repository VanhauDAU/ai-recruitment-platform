import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { disconnectGoogle, googleConnectionKeys, startGoogleConnect, useGoogleConnection } from '@/entities/account/google-connection'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { mainSitePath } from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'
import { formatDayMonthYear } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Alert, Badge, Button, SkeletonText, TextLink } from '@/shared/ui/core'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import GoogleButton from '@/shared/ui/google/GoogleButton'
import BrandIcon from '@/shared/ui/icons/BrandIcon'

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
    <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface p-4" aria-labelledby="google-meet-heading">
      <header className="flex flex-wrap items-center gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-lg text-fg">
          <BrandIcon brand="google" />
        </span>
        <h3 id="google-meet-heading" className="text-sm font-semibold text-fg">{m.employer_account_google_title()}</h3>
        {google.connected && (
          <Badge tone={expired ? 'warning' : 'success'}>
            {expired ? m.employer_account_google_status_expired() : m.employer_account_google_status_connected()}
          </Badge>
        )}
      </header>
      {callback && <Alert tone={callback[0]} title={callback[1]()} onClose={clearCallback} />}
      <p className="max-w-prose text-sm leading-6 text-fg-muted">
        {m.employer_account_google_intro()}{' '}
        <TextLink href={mainSitePath('/chinh-sach-bao-mat')} target="_blank" rel="noopener">{m.employer_account_google_privacy()}</TextLink>
      </p>
      {google.connected && (
        <p className="text-sm text-fg">
          {m.employer_account_google_account({ email: google.email, date: formatDayMonthYear(google.connected_at) })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {(!google.connected || expired) && (
          <GoogleButton loading={connect.isPending} onClick={() => connect.mutate()}>
            {expired ? m.employer_account_google_reconnect() : m.employer_account_google_connect()}
          </GoogleButton>
        )}
        {google.connected && (
          <Button variant="ghost" danger loading={disconnect.isPending} onClick={confirmDisconnect}>
            {m.employer_account_google_disconnect()}
          </Button>
        )}
      </div>
      {confirmationModal}
    </section>
  )
}
