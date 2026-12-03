import BrandLoader from '@/shared/ui/BrandLoader'
import { MascotEmpty } from '@/shared/ui/mascot'
import UserCvCard from './UserCvCard'

// Khối danh sách CV (đã tạo / đã tải lên) — chỉ khác tiêu đề, nút hành động
// và trạng thái rỗng nên dùng chung một section.
export default function CvListSection({ title, action, emptyText, cvs, loading, onRefresh }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-800 sm:text-[17px]">{title}</h3>
        <button
          type="button"
          onClick={action.onClick}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[var(--brand-primary-hover)] cursor-pointer"
        >
          {action.label}
        </button>
      </div>

      <div className="mt-6">
        {loading ? (
          <div className="flex justify-center py-10">
            <BrandLoader size={40} />
          </div>
        ) : cvs.length === 0 ? (
          <MascotEmpty className="py-8" scene="emptyStateCv" description={<p className="font-semibold text-slate-400">{emptyText}</p>} />
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {cvs.map((cv) => (
              <UserCvCard key={cv.public_id} cv={cv} onRefresh={onRefresh} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
