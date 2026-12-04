import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useCurrentUrl } from '@/shared/hooks/use-current-url'
import { withReturnUrl } from '@/shared/lib/return-url'
import { toast } from '@/shared/lib/toast'
import { Button, Checkbox, ChoiceCard, Dialog } from '@/shared/ui/core'
import { launchPlan, planPayload } from '../lib/launch-plan'
import { useLaunchSelection } from '../model/use-launch-selection'
import LaunchJobMeta from './LaunchJobMeta'

function JobChecklist({ title, hint, jobs, badge, chosen, onToggle, targetDate }) {
  if (!jobs.length) return null
  return (
    <section className="flex flex-col gap-2">
      <div>
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        <p className="text-[13px] text-fg-muted">{hint}</p>
      </div>
      <ul className="flex flex-col gap-2">
        {jobs.map((job) => {
          const checked = chosen.has(job.public_id)
          return (
            <li key={job.public_id} className={`rounded-lg border px-3.5 py-3 ${checked ? 'border-brand bg-brand-soft/40' : 'border-line bg-surface'}`}>
              <Checkbox
                checked={checked}
                onChange={(next) => onToggle(job.public_id, next)}
                description={<LaunchJobMeta job={job} badge={badge} targetDate={targetDate} />}
              >
                <span className="font-medium text-fg">{job.title || m.employer_campaign_select_untitled()}</span>
              </Checkbox>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Thêm tin vào chiến dịch chưa chạy: hỏi chọn tin có sẵn (tin nháp của chiến dịch đã bỏ ra, tin
 * đang hiển thị chưa thuộc chiến dịch nào còn chạy) hay tạo tin mới. Tạo tin mới mở trình đăng tin
 * gắn sẵn chiến dịch, lưu xong quay về đúng trang này.
 */
export default function AddCampaignJobDialog({ campaign, overview, open, onClose }) {
  const navigate = useNavigate()
  const here = useCurrentUrl()
  const [step, setStep] = useState('choose')
  const [chosen, setChosen] = useState(() => new Set())
  const plan = launchPlan(overview)
  const available = plan.idleDrafts.length + plan.freeLive.length
  const targetDate = campaign.is_continuous ? null : campaign.target_date
  const close = () => {
    onClose()
    setStep('choose')
    setChosen(new Set())
  }
  const selection = useLaunchSelection(campaign.public_id, {
    onSuccess: () => {
      toast.success(m.employer_campaign_plan_added({ count: chosen.size }))
      close()
    },
  })
  const toggle = (publicId, checked) => setChosen((current) => {
    const next = new Set(current)
    if (checked) next.add(publicId)
    else next.delete(publicId)
    return next
  })
  const pick = (jobs) => jobs.map((job) => job.public_id).filter((id) => chosen.has(id))
  const save = () => selection.mutate(planPayload(overview, { add: { publish: pick(plan.idleDrafts), attach: pick(plan.freeLive) } }))
  const createPath = withReturnUrl(`${employerAppPath('/tin-tuyen-dung/tao-moi')}?campaign=${campaign.public_id}`, here)

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!selection.isPending}
      size={step === 'existing' ? 'lg' : 'md'}
      title={step === 'existing' ? m.employer_campaign_add_job_existing() : m.employer_campaign_add_job_title()}
      description={step === 'existing' ? m.employer_campaign_add_job_existing_hint() : m.employer_campaign_add_job_description()}
      footerStart={step === 'existing' && (
        <Button variant="ghost" icon={<ArrowLeft aria-hidden />} disabled={selection.isPending} onClick={() => setStep('choose')}>
          {m.employer_campaign_add_job_back()}
        </Button>
      )}
      footer={step === 'existing' && (
        <Button variant="primary" loading={selection.isPending} disabled={!chosen.size} onClick={save}>
          {m.employer_campaign_add_job_submit({ count: chosen.size })}
        </Button>
      )}
    >
      {step === 'choose' ? (
        <div className="flex flex-col gap-2">
          <ChoiceCard
            title={m.employer_campaign_add_job_existing()}
            description={available ? m.employer_campaign_add_job_existing_count({ count: available }) : m.employer_campaign_add_job_existing_none()}
            disabled={!available}
            onClick={() => setStep('existing')}
          />
          <ChoiceCard
            title={m.employer_campaign_add_job_new()}
            description={m.employer_campaign_add_job_new_hint()}
            onClick={() => navigate(createPath)}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <JobChecklist
            title={m.employer_campaign_select_drafts_title()}
            hint={m.employer_campaign_select_drafts_hint()}
            jobs={plan.idleDrafts}
            badge={{ label: m.employer_campaign_jobs_status_draft(), tone: 'neutral' }}
            chosen={chosen}
            onToggle={toggle}
            targetDate={targetDate}
          />
          <JobChecklist
            title={m.employer_campaign_select_live_title()}
            hint={m.employer_campaign_select_live_hint()}
            jobs={plan.freeLive}
            badge={{ label: m.employer_campaign_select_live_badge(), tone: 'success' }}
            chosen={chosen}
            onToggle={toggle}
            targetDate={targetDate}
          />
        </div>
      )}
    </Dialog>
  )
}
