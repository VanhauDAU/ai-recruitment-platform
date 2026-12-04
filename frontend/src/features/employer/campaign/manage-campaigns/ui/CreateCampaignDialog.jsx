import { useNavigate } from 'react-router'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Button, Dialog } from '@/shared/ui/core'
import { StickyActions } from '@/shared/ui/layout'
import CampaignInfoForm from './CampaignInfoForm'

const NEW_CAMPAIGN = { name: '', status: 'draft', budget_source: 'company', is_continuous: false }

/**
 * Tạo chiến dịch bằng một hộp thoại: chỉ tên và thời gian, tạo nháp rồi mở trang chiến dịch, nơi NTD
 * thêm tin, kênh, ngân sách và kích hoạt.
 */
export default function CreateCampaignDialog({ open, onClose }) {
  const navigate = useNavigate()
  return (
    <Dialog open={open} onClose={onClose} title={m.employer_campaign_create_title()} description={m.employer_campaign_create_description()}>
      {open && (
        <CampaignInfoForm
          campaign={NEW_CAMPAIGN}
          essentials
          onSaved={(saved) => navigate(employerAppPath(`/chien-dich/${saved.public_id}`), { replace: true })}
          renderActions={({ pending }) => (
            <StickyActions>
              <Button disabled={pending} onClick={onClose}>{m.employer_campaign_cancel()}</Button>
              <Button type="submit" variant="primary" loading={pending}>{m.employer_campaign_create_submit()}</Button>
            </StickyActions>
          )}
        />
      )}
    </Dialog>
  )
}
