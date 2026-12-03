import JobQuickView from './JobQuickView'
import { Sheet } from '@/shared/ui/core'

export default function JobListOverlays({
  filterDrawerOpen,
  filterSidebar,
  isAuthenticated,
  isDesktop,
  quickViewJob,
  onFilterDrawerClose,
  onQuickViewClose,
  onRequireLogin,
}) {
  return (
    <>
      <Sheet
        open={filterDrawerOpen}
        onClose={onFilterDrawerClose}
        side="left"
        closePlacement="start"
        flush
        title="Lọc nâng cao"
        className="job-filter-drawer [--ds-sheet-width:320px] lg:hidden [&_.ds-sheet\_\_header]:!px-4 [&_.ds-sheet\_\_header]:!py-3"
      >
        <div className="h-full [&_.filter-sidebar]:h-full">{filterSidebar}</div>
      </Sheet>

      <Sheet
        open={Boolean(quickViewJob) && !isDesktop}
        onClose={onQuickViewClose}
        side="bottom"
        closePlacement="start"
        closable={false}
        label={quickViewJob?.title}
        flush
        className="h-[92%] !rounded-t-2xl lg:hidden"
      >
        {quickViewJob && (
          <div className="h-full overflow-y-auto [&>div]:!rounded-none [&>div]:!border-0">
            <JobQuickView
              job={quickViewJob}
              onClose={onQuickViewClose}
              isAuthenticated={isAuthenticated}
              onRequireLogin={onRequireLogin}
            />
          </div>
        )}
      </Sheet>
    </>
  )
}
