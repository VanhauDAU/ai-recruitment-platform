import { ChevronRightIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import ArrowButton from '@/shared/ui/ArrowButton'

const GROUPS_PER_PAGE = 6

export default function CategoryMenu({ categories, banner }) {
  const navigate = useNavigate()
  const { parents, childrenOf } = useMemo(() => {
    const childrenOf = {}
    for (const c of categories) (childrenOf[c.parent ?? 'root'] ||= []).push(c)
    return { parents: childrenOf.root || [], childrenOf }
  }, [categories])

  const [activeId, setActiveId] = useState(null)
  const [page, setPage] = useState(0)
  const totalPages = Math.ceil(parents.length / GROUPS_PER_PAGE)
  const pageParents = parents.slice(page * GROUPS_PER_PAGE, page * GROUPS_PER_PAGE + GROUPS_PER_PAGE)
  const jobs = activeId != null ? childrenOf[activeId] || [] : []
  const go = (id) => navigate(`/viec-lam?cat=${id}`)

  function changePage(next) {
    setPage(next)
    setActiveId(null)
  }

  if (parents.length === 0) return banner ? <div className="aspect-[2/1] md:aspect-auto md:h-[360px]">{banner}</div> : null

  return (
    <div
      className="flex flex-col md:flex-row bg-white rounded-lg border border-gray-200 overflow-hidden md:min-h-[360px]"
      onMouseLeave={() => setActiveId(null)}
    >
      {/* Cột 1: NHÓM NGHỀ */}
      <div className="w-full md:w-64 shrink-0 md:border-r border-gray-100 flex flex-col">
        <ul className="flex-1 py-2">
          {pageParents.map((p) => (
            <li key={p.id}>
              <button
                onMouseEnter={() => setActiveId(p.id)}
                onClick={() => go(p.id)}
                className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm text-left cursor-pointer transition ${
                  activeId === p.id
                    ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] font-medium'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <span className="truncate">{p.name}</span>
                <ChevronRightIcon className="text-[10px] shrink-0" />
              </button>
            </li>
          ))}
        </ul>

        {totalPages > 1 && (
          <div className="flex items-center px-4 py-3 border-t border-gray-100">
            <span className="text-sm font-medium text-gray-500">
              <span className="text-[var(--brand-primary)]">{page + 1}</span>/{totalPages}
            </span>
            <div className="ml-auto flex gap-2">
              <ArrowButton dir="left" disabled={page === 0} onClick={() => changePage(page - 1)} />
              <ArrowButton dir="right" disabled={page === totalPages - 1} onClick={() => changePage(page + 1)} />
            </div>
          </div>
        )}
      </div>

      {/* Cột 2 + 3: NGHỀ | VỊ TRÍ CHUYÊN MÔN (hiện khi hover nhóm nghề, chỉ desktop).
          Mobile không có hover nên carousel luôn hiện, đặt lên trên danh sách nhóm nghề. */}
      <div className="order-first md:order-none flex flex-1 flex-col min-w-0">
        {activeId != null && (
          <div className="hidden md:flex flex-1 flex-col">
            <div className="grid grid-cols-[200px_1fr] gap-3 px-5 pt-4 pb-2 text-xs font-semibold text-gray-400 tracking-wide border-b border-gray-50">
              <span>NGHỀ</span>
              <span>VỊ TRÍ CHUYÊN MÔN</span>
            </div>
            {jobs.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-400">Chưa có danh mục con.</p>
            ) : (
              <div className="overflow-auto max-h-[320px] divide-y divide-gray-50">
                {jobs.map((j) => (
                  <div key={j.id} className="grid grid-cols-[200px_1fr] gap-3 px-5 py-3">
                    <button
                      onClick={() => go(j.id)}
                      className="text-left text-sm font-medium text-gray-800 hover:text-[var(--brand-primary)] cursor-pointer"
                    >
                      {j.name}
                    </button>
                    <div className="flex flex-wrap gap-2 content-start">
                      {(childrenOf[j.id] || []).map((p) => (
                        <button
                          key={p.id}
                          onClick={() => go(p.id)}
                          className="px-3 py-1 text-sm text-gray-600 bg-gray-50 rounded-full cursor-pointer hover:bg-[var(--brand-primary-soft)] hover:text-[var(--brand-primary)] transition"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {banner && (
          <div className={`p-2 sm:p-3 aspect-[2/1] md:aspect-auto md:flex-1 ${activeId != null ? 'md:hidden' : ''}`}>
            {banner}
          </div>
        )}
      </div>
    </div>
  )
}
