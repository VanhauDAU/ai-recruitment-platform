import './job-card.css'
import { Skeleton, SkeletonBlock } from '@/shared/ui/core'

export default function JobCardSkeleton() {
  return (
    <div className="job-card flex gap-4 rounded-xl border border-gray-200 bg-white p-4">
      <Skeleton width={80} height={80} radius={6} className="job-card__logo-skeleton !rounded-lg" />
      <div className="flex-1">
        <SkeletonBlock title="55%" rows={2} widths={['35%', '70%']} />
      </div>
    </div>
  )
}
