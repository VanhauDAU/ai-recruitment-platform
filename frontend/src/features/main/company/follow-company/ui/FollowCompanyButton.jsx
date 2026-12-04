import { BellIcon, CheckIcon, PlusIcon } from 'lucide-react'
import { useCandidateAudience } from '@/entities/account/session'
import { useCompanyFollow } from '../model/use-company-follow'
import './follow-company.css'

export default function FollowCompanyButton({ publicId, onRequireLogin, className = 'inline-flex' }) {
  const audience = useCandidateAudience()
  const follow = useCompanyFollow(publicId)
  if (!audience) return null

  const { following, notifyNewJobs } = follow
  const busy = follow.isLoading || follow.isPending

  function toggle() {
    if (audience === 'guest') onRequireLogin(() => follow.setFollowing(true))
    else follow.setFollowing(!following)
  }

  return (
    <div className={`follow-company ${className}`}>
      <button
        type="button"
        className="follow-company__toggle"
        aria-pressed={following}
        title={following ? 'Bỏ theo dõi công ty' : undefined}
        disabled={busy}
        onClick={toggle}
      >
        {following ? <CheckIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />}
        {following ? 'Đang theo dõi' : 'Theo dõi'}
      </button>
      {following && (
        <button
          type="button"
          role="switch"
          className="follow-company__notify"
          aria-checked={notifyNewJobs}
          aria-label="Nhận email việc làm mới"
          title={notifyNewJobs ? 'Đang nhận email việc làm mới' : 'Đã tắt email việc làm mới'}
          disabled={busy}
          onClick={() => follow.setNotifyNewJobs(!notifyNewJobs)}
        >
          {notifyNewJobs ? <BellIcon fill="currentColor" aria-hidden="true" /> : <BellIcon aria-hidden="true" />}
        </button>
      )}
    </div>
  )
}
