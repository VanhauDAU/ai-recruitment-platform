import { MapPinIcon } from 'lucide-react'
import { formatAdminJobDate } from '@/entities/job/admin-job'
import { Badge, DescriptionList, EmptyState } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import {
  adminJobEnumLabel,
  formatAdminJobSalary,
} from '../model/detail-presentation'
import AdminJobRichText from './AdminJobRichText'

function TagList({ items, labelKey }) {
  if (!items?.length) return 'Chưa cung cấp'
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((item) => <Badge key={item.id}>{item[labelKey]}</Badge>)}
    </span>
  )
}

function Conditions({ job }) {
  const conditions = [
    { key: 'salary', label: 'Thu nhập', value: formatAdminJobSalary(job) },
    { key: 'deadline', label: 'Hạn nộp', value: formatAdminJobDate(job.deadline) },
    {
      key: 'work-types',
      label: 'Hình thức làm việc',
      value: (job.work_types || []).map(adminJobEnumLabel).join(', ') || adminJobEnumLabel(job.work_type),
    },
    { key: 'employment', label: 'Loại hợp đồng', value: adminJobEnumLabel(job.employment_type) },
    { key: 'experience', label: 'Kinh nghiệm', value: adminJobEnumLabel(job.experience_years) },
    { key: 'position', label: 'Cấp bậc', value: adminJobEnumLabel(job.position_level) },
    { key: 'education', label: 'Học vấn', value: adminJobEnumLabel(job.education_level) },
    { key: 'gender', label: 'Giới tính', value: adminJobEnumLabel(job.gender_requirement) },
    {
      key: 'age',
      label: 'Độ tuổi',
      value: job.age_min || job.age_max
        ? `${job.age_min || '—'} – ${job.age_max || '—'}`
        : 'Không yêu cầu',
    },
    { key: 'vacancies', label: 'Số lượng', value: job.number_of_vacancies ?? 'Không giới hạn' },
    { key: 'categories', label: 'Chuyên môn', value: <TagList items={job.category_assignments} labelKey="category_name" />, full: true },
    { key: 'skills', label: 'Kỹ năng', value: <TagList items={job.job_skills} labelKey="skill_name" />, full: true },
    { key: 'benefits', label: 'Quyền lợi chuẩn hóa', value: <TagList items={job.job_benefits} labelKey="benefit_name" />, full: true },
    { key: 'languages', label: 'Ngoại ngữ', value: <TagList items={job.language_requirements} labelKey="language_name" />, full: true },
  ]
  return (
    <Panel
      title="Điều kiện và phân loại"
      description="Thu nhập, kinh nghiệm, cấp bậc và phân loại"
      actions={<Badge>{`${conditions.length} trường`}</Badge>}
    >
      <DescriptionList columns={2} items={conditions} />
    </Panel>
  )
}

function Workplace({ job }) {
  const locations = job.job_locations || []
  return (
    <Panel
      title="Địa điểm và lịch làm việc"
      description="Nơi làm việc và ghi chú lịch làm việc"
      actions={<Badge>{`${locations.length} địa điểm`}</Badge>}
    >
      {locations.length ? (
        <ul className="m-0 grid list-none gap-2 p-0">
          {locations.map((item) => (
            <li key={item.id} className="flex items-start gap-2 rounded-lg border border-line bg-subtle p-3 text-sm">
              <MapPinIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-strong" />
              <span className="grid gap-0.5">
                <strong className="font-medium">{item.location_name}, {item.province_name}</strong>
                <span className="text-xs text-fg-muted">{item.address_detail || 'Không có địa chỉ chi tiết'}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : <EmptyState compact title="Chưa có địa điểm" />}
      {job.work_schedule_note && (
        <div className="mt-4 border-l-2 border-brand pl-3 text-sm">
          <strong className="font-medium">Ghi chú lịch làm việc</strong>
          <p className="m-0 mt-1 text-fg-muted">{job.work_schedule_note}</p>
        </div>
      )}
    </Panel>
  )
}

export default function AdminJobContentSections({ job, tab }) {
  if (tab === 'conditions') return <Conditions job={job} />
  if (tab === 'workplace') return <Workplace job={job} />
  return (
    <Panel
      title="Nội dung tuyển dụng"
      description="Mô tả, yêu cầu và quyền lợi do nhà tuyển dụng gửi"
    >
      <div className="grid gap-5 divide-y divide-line [&>section+section]:pt-5">
        <section>
          <h3 className="m-0 mb-2 text-sm font-semibold">Mô tả công việc</h3>
          <AdminJobRichText html={job.description} />
        </section>
        <section>
          <h3 className="m-0 mb-2 text-sm font-semibold">Yêu cầu ứng viên</h3>
          <AdminJobRichText html={job.requirements} />
        </section>
        <section>
          <h3 className="m-0 mb-2 text-sm font-semibold">Quyền lợi</h3>
          <AdminJobRichText html={job.benefits} />
        </section>
      </div>
    </Panel>
  )
}
