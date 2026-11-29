import { ClockCircleOutlined } from '@ant-design/icons'
import { useMutation } from '@tanstack/react-query'
import { Button, Result } from 'antd'
import { Link, useInRouterContext } from 'react-router'
import dayjs from '@/shared/lib/dayjs'
import { cancelMyCompanyJoinRequest } from '@/entities/account/employer-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { EMPLOYER_VERIFY_URL } from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'

/** A join request waiting for its decider (owner, or admin); cancel it to pick another company. */
export default function PendingCompanyJoin({ joinRequest, onChanged }) {
  const inRouter = useInRouterContext()
  const cancel = useMutation({
    mutationFn: cancelMyCompanyJoinRequest,
    onSuccess: async () => {
      message.success(m.employer_company_join_cancelled())
      await onChanged()
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_company_join_cancel_failed())),
  })
  const backButton = inRouter ? (
    <Link key="back" to={EMPLOYER_VERIFY_URL}>
      <Button type="primary">{m.employer_company_join_back_to_verify()}</Button>
    </Link>
  ) : (
    <a key="back" href={EMPLOYER_VERIFY_URL}>
      <Button type="primary">{m.employer_company_join_back_to_verify()}</Button>
    </a>
  )
  return (
    <Result
      icon={<ClockCircleOutlined className="text-amber-500" />}
      title={m.employer_company_join_pending_title({ company: joinRequest.company_name })}
      subTitle={(
        <div className="space-y-2">
          <p>
            {m.employer_company_join_pending_subtitle({
              time: dayjs(joinRequest.created_at).format('DD/MM/YYYY HH:mm'),
              decider: joinRequest.awaiting_admin
                ? m.employer_company_join_decider_admin()
                : m.employer_company_join_decider_owner(),
            })}
          </p>
          <p className="text-xs text-slate-500">{m.employer_company_join_parallel_hint()}</p>
        </div>
      )}
      extra={[
        backButton,
        <Button key="cancel" loading={cancel.isPending} onClick={() => cancel.mutate()}>
          {m.employer_company_join_cancel()}
        </Button>,
      ]}
    />
  )
}
