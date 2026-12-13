import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createMeetLink, googleConnectionKeys, isGoogleReconnectError, useGoogleConnection } from '@/entities/account/google-connection'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_INTEGRATIONS_URL } from '@/shared/config/portals'
import { toast } from '@/shared/lib/toast'
import GoogleButton from '@/shared/ui/google/GoogleButton'

/** Tạo phòng Google Meet điền vào ô link họp; chưa kết nối Google thì mở trang Tích hợp ở tab mới. */
export default function CreateMeetLinkButton({ onCreated }) {
  const queryClient = useQueryClient()
  const { data: google } = useGoogleConnection()
  const create = useMutation({
    mutationFn: createMeetLink,
    onSuccess: (url) => {
      onCreated(url)
      toast.success(m.interview_meet_created())
    },
    onError: (error) => {
      if (isGoogleReconnectError(error)) queryClient.invalidateQueries({ queryKey: googleConnectionKeys.status })
      toast.error(getApiErrorMessage(error, m.interview_meet_failed()))
    },
  })

  if (!google?.available) return null
  if (google.status !== 'connected') {
    return (
      <div className="iv-meet__bar">
        <GoogleButton href={EMPLOYER_INTEGRATIONS_URL}>
          {google.connected ? m.interview_meet_reconnect() : m.interview_meet_connect()}
        </GoogleButton>
      </div>
    )
  }
  return (
    <div className="iv-meet__bar">
      <GoogleButton logo="meet" loading={create.isPending} onClick={() => create.mutate()}>
        {m.interview_meet_create()}
      </GoogleButton>
      <span className="iv-meet__hint" title={google.email}>{m.interview_meet_account({ email: google.email })}</span>
    </div>
  )
}
