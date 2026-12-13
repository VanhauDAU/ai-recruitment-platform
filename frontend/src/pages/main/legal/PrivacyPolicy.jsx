import { Link } from 'react-router'
import { getIntlLocale, getLocale, m } from '@/shared/config/i18n'
import { EMPLOYER_DATA_PROTECTION_URL, EMPLOYER_INTEGRATIONS_URL } from '@/shared/config/portals'

const EFFECTIVE_DATE = '2026-12-13'
const GOOGLE_POLICY_URL = 'https://developers.google.com/terms/api-services-user-data-policy'
const GOOGLE_PERMISSIONS_URL = 'https://myaccount.google.com/permissions'
const POLICY_LINK_CLASS = 'font-semibold text-[var(--brand-primary)] underline'

const processingSections = [
  [m.privacy_policy_purposes_title, m.privacy_policy_purposes_body],
  [m.privacy_policy_ai_title, m.privacy_policy_ai_body],
  [m.privacy_policy_sharing_title, m.privacy_policy_sharing_body],
  [m.privacy_policy_retention_title, m.privacy_policy_retention_body],
]

function PolicySection({ title, children }) {
  return (
    <section>
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  )
}

function GoogleDataCommitment({ locale }) {
  return (
    <p lang={locale}>
      {m.privacy_policy_google_commitment_before({}, { locale })}{' '}
      <a className={POLICY_LINK_CLASS} href={GOOGLE_POLICY_URL}>Google API Services User Data Policy</a>
      {m.privacy_policy_google_commitment_after({}, { locale })}
    </p>
  )
}

export default function PrivacyPolicy() {
  const effectiveDate = new Intl.DateTimeFormat(getIntlLocale(), {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(EFFECTIVE_DATE))

  return (
    <div className="bg-slate-50 py-10 sm:py-14">
      <article className="mx-auto max-w-4xl rounded-2xl bg-white px-5 py-8 shadow-sm ring-1 ring-slate-200 sm:px-10 sm:py-12">
        <p className="text-sm font-bold uppercase tracking-wider text-[var(--brand-primary)]">ProCV</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{m.privacy_policy_title()}</h1>
        <p className="mt-3 text-sm text-slate-500">
          {m.privacy_policy_effective_from()}{' '}
          <time dateTime={EFFECTIVE_DATE}>{effectiveDate}</time>
        </p>

        <div className="mt-8 space-y-7 text-sm leading-6 text-slate-700">
          <p>{m.privacy_policy_intro()}</p>
          <PolicySection title={m.privacy_policy_collection_title()}>
            <ul className="list-disc space-y-1 pl-5">
              <li>{m.privacy_policy_collection_account()}</li>
              <li>{m.privacy_policy_collection_candidate()}</li>
              <li>{m.privacy_policy_collection_employer()}</li>
              <li>{m.privacy_policy_collection_activity()}</li>
            </ul>
          </PolicySection>
          <PolicySection title={m.privacy_policy_google_title()}>
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>{m.privacy_policy_google_sign_in()}</strong> {m.privacy_policy_google_sign_in_body()}</li>
              <li><strong>Google Meet.</strong> {m.privacy_policy_google_meet_body()}</li>
            </ul>
            <p>{m.privacy_policy_google_use()}</p>
            <p>
              {m.privacy_policy_google_revoke_before()}{' '}
              <a className={POLICY_LINK_CLASS} href={EMPLOYER_INTEGRATIONS_URL}>
                {m.privacy_policy_google_integrations()}
              </a>{' '}{m.privacy_policy_google_revoke_or()}{' '}
              <a className={POLICY_LINK_CLASS} href={GOOGLE_PERMISSIONS_URL}>
                {m.privacy_policy_google_permissions()}
              </a>.
            </p>
            <p>{m.privacy_policy_google_revoke_after()}</p>
            {getLocale() === 'vi' && <GoogleDataCommitment locale="vi" />}
            <GoogleDataCommitment locale="en" />
          </PolicySection>
          {processingSections.map(([heading, body]) => (
            <PolicySection key={heading()} title={heading()}>
              <p>{body()}</p>
            </PolicySection>
          ))}
          <PolicySection title={m.privacy_policy_rights_title()}>
            <p>{m.privacy_policy_rights_law()}</p>
            <p>{m.privacy_policy_rights_body()}</p>
            <p>{m.privacy_policy_rights_requests()}</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <Link className={POLICY_LINK_CLASS} to="/tai-khoan/cai-dat-bao-mat">
                  {m.privacy_policy_candidate_settings()}
                </Link>
              </li>
              <li>
                <a className={POLICY_LINK_CLASS} href={EMPLOYER_DATA_PROTECTION_URL}>
                  {m.privacy_policy_employer_settings()}
                </a>
              </li>
            </ul>
          </PolicySection>
          <PolicySection title={m.privacy_policy_security_title()}>
            <p>{m.privacy_policy_security_body()}</p>
          </PolicySection>
          <PolicySection title={m.cookie_policy_title()}>
            <p>{m.privacy_policy_cookie_body()}</p>
            <Link className={POLICY_LINK_CLASS} to="/chinh-sach-cookie">{m.cookie_policy_title()}</Link>
          </PolicySection>
          <PolicySection title={m.privacy_policy_contact_title()}>
            <p>{m.privacy_policy_contact_body()}</p>
            <Link className={POLICY_LINK_CLASS} to="/tro-giup/lien-he-ho-tro">{m.privacy_policy_contact_link()}</Link>
          </PolicySection>
        </div>
        <Link to="/" className="mt-9 inline-flex font-semibold text-[var(--brand-primary)] hover:underline">
          {m.cookie_policy_back_home()}
        </Link>
      </article>
    </div>
  )
}
