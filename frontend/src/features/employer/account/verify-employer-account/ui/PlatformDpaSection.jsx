import { ExternalLinkIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Alert, Badge, Button, Checkbox, TextLink } from '@/shared/ui/core'
import { Panel, StickyActions } from '@/shared/ui/layout'

/** Thỏa thuận xử lý DLCN giữa nền tảng và NTD: đọc, đồng ý phiên bản hiện hành do server cấp. */
export default function PlatformDpaSection({
  sectionRef,
  siteName,
  currentDpaAccepted,
  platformDpaUrl,
  dpaStatus,
  graceExpiresAt,
  agreementAcceptedAt,
  dpaPolicyAvailable,
  platformAgreementAccepted,
  onAgreementChange,
  submitting,
  onConfirm,
}) {
  // Một vùng một thông báo: hạn chót/khóa do DPA cũ, hoặc phiên bản hiện hành chưa sẵn sàng.
  const notice = dpaStatus === 'grace'
    ? { tone: 'warning', title: graceExpiresAt ? m.employer_account_dpa_grace_until({ date: graceExpiresAt }) : m.employer_account_dpa_grace(), body: m.employer_account_dpa_grace_desc() }
    : dpaStatus === 'hold'
      ? { tone: 'danger', title: m.employer_account_dpa_hold_title(), body: m.employer_account_dpa_hold_desc() }
      : !currentDpaAccepted && !dpaPolicyAvailable
        ? { tone: 'warning', title: m.employer_account_dpa_policy_unavailable_title(), body: m.employer_account_dpa_policy_unavailable_desc() }
        : null
  const agreementLink = platformDpaUrl
    ? <TextLink href={platformDpaUrl} target="_blank" rel="noreferrer">{m.employer_account_dpa_agree_link()}</TextLink>
    : m.employer_account_dpa_agree_link()

  return (
    <div ref={sectionRef}>
      <Panel
        title={m.employer_account_dpa_platform_heading({ siteName })}
        actions={(
          <Badge tone={currentDpaAccepted ? 'success' : 'neutral'}>
            {currentDpaAccepted ? m.employer_account_dpa_confirmed() : m.employer_account_dpa_not_confirmed()}
          </Badge>
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="text-sm leading-6 text-fg-muted">
            <p>{m.employer_account_dpa_platform_intro({ siteName })}</p>
            {platformDpaUrl && (
              <TextLink href={platformDpaUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1">
                {m.employer_account_dpa_view_full()} <ExternalLinkIcon aria-hidden />
              </TextLink>
            )}
          </div>
          {notice && <Alert tone={notice.tone} title={notice.title}>{notice.body}</Alert>}
          {currentDpaAccepted ? (
            <p className="text-sm text-success">
              {agreementAcceptedAt ? m.employer_account_dpa_accepted_at({ date: agreementAcceptedAt }) : m.employer_account_dpa_accepted()}
            </p>
          ) : (
            <>
              <Checkbox disabled={!dpaPolicyAvailable} checked={platformAgreementAccepted} onChange={onAgreementChange}>
                {m.employer_account_dpa_agree_before()}{agreementLink}
              </Checkbox>
              <StickyActions>
                <Button variant="primary" disabled={!dpaPolicyAvailable || !platformAgreementAccepted} loading={submitting} onClick={onConfirm}>
                  {m.employer_account_dpa_confirm()}
                </Button>
              </StickyActions>
            </>
          )}
        </div>
      </Panel>
    </div>
  )
}
