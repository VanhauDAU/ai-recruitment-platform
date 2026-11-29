import { LinkOutlined } from '@ant-design/icons'
import { Alert, Button, Checkbox, Tag } from 'antd'
import { m } from '@/shared/config/i18n'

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
  return (
    <section ref={sectionRef} className="min-w-0 rounded-lg border border-slate-200 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-800">{m.employer_account_dpa_platform_heading({ siteName })}</h2>
        <Tag color={currentDpaAccepted ? 'green' : 'default'} className="!m-0 !rounded-full !border-0 !px-3">
          {currentDpaAccepted ? m.employer_account_dpa_confirmed() : m.employer_account_dpa_not_confirmed()}
        </Tag>
      </div>
      <p className="mt-5 text-sm leading-6 text-slate-600">{m.employer_account_dpa_platform_intro({ siteName })}</p>
      {platformDpaUrl && (
        <a
          href={platformDpaUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-sm font-medium !text-[var(--brand-primary)] hover:!text-[var(--brand-primary-hover)]"
        >
          {m.employer_account_dpa_view_full()} <LinkOutlined />
        </a>
      )}

      {dpaStatus === 'grace' && (
        <Alert
          className="mt-4"
          type="warning"
          showIcon
          title={graceExpiresAt ? m.employer_account_dpa_grace_until({ date: graceExpiresAt }) : m.employer_account_dpa_grace()}
          description={m.employer_account_dpa_grace_desc()}
        />
      )}
      {dpaStatus === 'hold' && (
        <Alert
          className="mt-4"
          type="error"
          showIcon
          title={m.employer_account_dpa_hold_title()}
          description={m.employer_account_dpa_hold_desc()}
        />
      )}

      {currentDpaAccepted ? (
        <p className="mt-4 text-sm text-[var(--brand-primary-hover)]">
          {agreementAcceptedAt ? m.employer_account_dpa_accepted_at({ date: agreementAcceptedAt }) : m.employer_account_dpa_accepted()}
        </p>
      ) : (
        <>
          {!dpaPolicyAvailable && (
            <Alert
              className="mt-4"
              type="warning"
              showIcon
              title={m.employer_account_dpa_policy_unavailable_title()}
              description={m.employer_account_dpa_policy_unavailable_desc()}
            />
          )}
          <div className="mt-4">
            <Checkbox
              disabled={!dpaPolicyAvailable}
              checked={platformAgreementAccepted}
              onChange={(event) => onAgreementChange(event.target.checked)}
              className="!flex !items-start !text-sm !leading-5 !text-slate-600"
            >
              {m.employer_account_dpa_agree_before()}
              {platformDpaUrl ? (
                <a
                  href={platformDpaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium !text-[var(--brand-primary)] hover:!text-[var(--brand-primary-hover)]"
                >
                  {m.employer_account_dpa_agree_link()}
                </a>
              ) : m.employer_account_dpa_agree_link()}
            </Checkbox>
          </div>
          <div className="mt-4 flex justify-stretch sm:justify-end">
            <Button
              type="primary"
              size="large"
              disabled={!dpaPolicyAvailable || !platformAgreementAccepted}
              loading={submitting}
              onClick={onConfirm}
              className="w-full !shadow-none sm:!min-w-[112px] sm:w-auto"
            >
              {m.employer_account_dpa_confirm()}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
