import { Plus, Share2Icon, Unlink, UsersIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  campaignKeys,
  disconnectSocialConnection,
  getPendingSocialAccounts,
  getSocialConnections,
  selectSocialAccount,
  startSocialConnect,
  useSocialNetworks,
} from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Alert, Avatar, Badge, Button, Dialog, EmptyState, IconButton, QueryState, RadioGroup, SkeletonText, StatusDot } from '@/shared/ui/core'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import BrandTile from '@/shared/ui/icons/BrandTile'

const CALLBACK_ERRORS = {
  denied: (network) => m.employer_account_social_error_denied({ network }),
  expired: () => m.employer_account_social_error_expired(),
  provider: (network) => m.employer_account_social_error_provider({ network }),
}
const STATUS_TONES = { connected: 'success', expired: 'warning' }
const BRAND_BY_KIND = { facebook_page: 'facebook', instagram: 'instagram', threads: 'threads', linkedin: 'linkedin', zalo: 'zalo', tiktok: 'tiktok' }

function AccountPicker({ network, nonce, onDone }) {
  const queryClient = useQueryClient()
  const [accountId, setAccountId] = useState('')
  const accountsQuery = useQuery({
    queryKey: campaignKeys.pendingAccounts(network.key, nonce),
    queryFn: () => getPendingSocialAccounts(network.key, nonce),
    retry: false,
  })
  const select = useMutation({
    mutationFn: () => selectSocialAccount(network.key, nonce, accountId),
    onSuccess: (connection) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.socialConnections })
      toast.success(m.employer_account_social_page_connected({ network: network.label, name: connection.account_name }))
      onDone()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_social_page_save_failed())),
  })

  return (
    <Dialog
      open
      onClose={onDone}
      dismissible={!select.isPending}
      title={m.employer_account_social_picker_title({ network: network.label })}
      footer={(
        <>
          <Button onClick={onDone} disabled={select.isPending}>{m.employer_account_docs_cancel()}</Button>
          <Button variant="primary" disabled={!accountId} loading={select.isPending} onClick={() => select.mutate()}>
            {m.employer_account_social_picker_ok()}
          </Button>
        </>
      )}
    >
      {accountsQuery.isError ? (
        <Alert tone="danger" title={getApiErrorMessage(accountsQuery.error, m.employer_account_social_picker_expired())} />
      ) : (
        <QueryState
          query={accountsQuery}
          skeleton={<SkeletonText lines={3} />}
          empty={<EmptyState compact title={m.employer_account_social_picker_empty({ network: network.label })} />}
        >
          {(accounts) => (
            <RadioGroup
              value={accountId}
              onChange={setAccountId}
              options={accounts.map((account) => ({
                value: account.id,
                label: (
                  <span className="inline-flex items-center gap-2">
                    <Avatar src={account.picture_url || undefined} name={account.name} size="sm" fallback="initials" />
                    {account.name}
                  </span>
                ),
              }))}
            />
          )}
        </QueryState>
      )}
    </Dialog>
  )
}

function NetworkCard({ network, connections, connecting, onConnect, onDisconnect }) {
  const headingId = `sc-${network.key}`
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-line bg-surface" aria-labelledby={headingId}>
      <header className="flex items-center gap-3 p-4">
        <BrandTile brand={BRAND_BY_KIND[network.channel_kind]}>
          {network.channel_kind === 'facebook_group' ? <UsersIcon aria-hidden className="size-5" /> : <Share2Icon aria-hidden className="size-5" />}
        </BrandTile>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 id={headingId} className="text-sm font-semibold text-fg">{network.label}</h3>
          <span className="text-xs text-fg-subtle">
            {connections.length ? m.employer_account_social_count({ count: connections.length }) : m.employer_account_social_empty()}
          </span>
        </span>
        <Button size="sm" icon={<Plus aria-hidden />} loading={connecting} onClick={() => onConnect(network.key)}>
          {connections.length ? m.employer_account_social_connect_more() : m.employer_account_social_connect()}
        </Button>
      </header>
      {network.simulated && (
        <div className="px-4 pb-3"><Badge tone="warning">{m.employer_account_social_simulated({ network: network.platform })}</Badge></div>
      )}
      {connections.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {connections.map((connection) => (
            <li key={connection.public_id} className="flex items-center gap-3 px-4 py-2.5">
              <Avatar src={connection.account_picture_url || undefined} name={connection.account_name} size="sm" fallback="initials" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg" title={connection.account_name}>{connection.account_name}</span>
              <StatusDot tone={STATUS_TONES[connection.status] || 'neutral'} className="text-xs text-fg-muted">{connection.status_label}</StatusDot>
              <IconButton
                size="sm"
                label={m.employer_account_social_disconnect_account({ name: connection.account_name })}
                onClick={() => onDisconnect(connection)}
              >
                <Unlink aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function SocialConnectionsPanel() {
  const queryClient = useQueryClient()
  const { requestConfirmation, confirmationModal } = useConfirmAction()
  const [searchParams, setSearchParams] = useSearchParams()
  const networksQuery = useSocialNetworks()
  const connectionsQuery = useQuery({ queryKey: campaignKeys.socialConnections, queryFn: getSocialConnections })
  const connect = useMutation({
    mutationFn: startSocialConnect,
    onSuccess: (url) => window.location.assign(url),
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_social_connect_failed())),
  })
  const disconnect = useMutation({
    mutationFn: disconnectSocialConnection,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: campaignKeys.socialConnections }),
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_account_social_disconnect_failed())),
  })
  const networks = networksQuery.data || []
  const connections = connectionsQuery.data || []
  const callbackNetwork = networks.find((network) => network.key === searchParams.get('network'))
  const nonce = searchParams.get('social_select')
  const callbackError = callbackNetwork && CALLBACK_ERRORS[searchParams.get('social_error')]?.(callbackNetwork.platform)
  const clearCallback = () => setSearchParams({}, { replace: true })
  const confirmDisconnect = (connection) => requestConfirmation({
    title: m.employer_account_social_disconnect_title({ name: connection.account_name }),
    description: m.employer_account_social_disconnect_desc(),
    confirmText: m.employer_account_social_disconnect(),
    danger: true,
    onConfirm: () => disconnect.mutateAsync(connection.public_id),
  })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-semibold text-fg">{m.employer_account_integrations_social()}</h2>
        <p className="text-sm text-fg-muted">{m.employer_account_social_intro()}</p>
      </div>
      {callbackError && <Alert tone="warning" title={callbackError} onClose={clearCallback} />}
      {networksQuery.isLoading || connectionsQuery.isLoading ? <SkeletonText lines={4} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {networks.map((network) => (
            <NetworkCard
              key={network.key}
              network={network}
              connections={connections.filter((connection) => connection.network === network.key)}
              connecting={connect.isPending && connect.variables === network.key}
              onConnect={connect.mutate}
              onDisconnect={confirmDisconnect}
            />
          ))}
        </div>
      )}
      {nonce && callbackNetwork && <AccountPicker network={callbackNetwork} nonce={nonce} onDone={clearCallback} />}
      {confirmationModal}
    </div>
  )
}
