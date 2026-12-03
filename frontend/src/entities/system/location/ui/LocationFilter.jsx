import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeftIcon, ChevronRightIcon, MapPinIcon, XIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Button, Checkbox, Popover, SearchInput, SkeletonText } from '@/shared/ui/core'
import { locationQueries } from '../api/location.queries'

// Selection model: draft[provinceId] = 'ALL' | number[] (specific ward ids).
// Applied value (props.value) is a flat id list — a province id means the whole
// province, a ward id means that single ward. Regrouping ids back into draft
// uses provinces + wardsCache (kept across open/close so re-opening restores checkboxes).
const NO_PROVINCES = []

export default function LocationFilter({ value = [], onChange, size = 'middle', displayLabel = '' }) {
  const queryClient = useQueryClient()
  const { data: provinces = NO_PROVINCES } = useQuery(locationQueries.provinces())
  const [open, setOpen] = useState(false)
  const [wardsCache, setWardsCache] = useState({})
  const [activeId, setActiveId] = useState(null)
  const [loadingWards, setLoadingWards] = useState(false)
  const [draft, setDraft] = useState({})
  const [loose, setLoose] = useState([]) // ward ids whose province is not in wardsCache yet
  const [provinceQuery, setProvinceQuery] = useState('')
  const [wardQuery, setWardQuery] = useState('')
  const [wardView, setWardView] = useState(false) // mobile drill-down
  const provinceIds = useMemo(() => new Set(provinces.map((p) => p.id)), [provinces])

  function groupValue(ids) {
    const draft = {}
    const loose = []
    for (const id of ids) {
      if (provinceIds.has(id)) {
        draft[id] = 'ALL'
      } else {
        const pid = Object.keys(wardsCache).find((p) => wardsCache[p].some((w) => w.id === id))
        if (pid && draft[pid] !== 'ALL') (draft[pid] ||= []).push(id)
        else if (!pid) loose.push(id)
      }
    }
    return { draft, loose }
  }

  // Rebuild draft from the applied value whenever the panel opens (or provinces
  // arrive while it is open), during render rather than in an effect.
  const [draftSource, setDraftSource] = useState({ open: false, provinces: NO_PROVINCES })
  if (draftSource.open !== open || draftSource.provinces !== provinces) {
    setDraftSource({ open, provinces })
    if (open && provinces.length > 0) {
      const grouped = groupValue(value)
      setDraft(grouped.draft)
      setLoose(grouped.loose)
      setWardView(false)
    }
  }

  async function openProvince(pid) {
    setActiveId(pid)
    setWardQuery('')
    setWardView(true)
    if (wardsCache[pid]) return
    setLoadingWards(true)
    try {
      const wards = await queryClient.fetchQuery(locationQueries.wards(pid))
      setWardsCache((prev) => ({ ...prev, [pid]: wards }))
      // Fold loose ward ids belonging to this province into the draft.
      setLoose((prevLoose) => {
        const ids = wards.map((w) => w.id)
        const belong = prevLoose.filter((id) => ids.includes(id))
        if (belong.length) {
          setDraft((prev) => ({ ...prev, [pid]: belong.length === ids.length ? 'ALL' : belong }))
        }
        return prevLoose.filter((id) => !ids.includes(id))
      })
    } finally {
      setLoadingWards(false)
    }
  }

  function toggleProvince(pid) {
    setDraft(({ [pid]: current, ...rest }) => (current ? rest : { ...rest, [pid]: 'ALL' }))
  }

  function toggleWard(pid, wid) {
    const all = (wardsCache[pid] || []).map((w) => w.id)
    setDraft((prev) => {
      const current = prev[pid]
      const set = new Set(current === 'ALL' ? all : Array.isArray(current) ? current : [])
      if (set.has(wid)) set.delete(wid)
      else set.add(wid)
      const next = { ...prev }
      if (set.size === 0) delete next[pid]
      else if (set.size === all.length) next[pid] = 'ALL'
      else next[pid] = [...set]
      return next
    })
  }

  const selectedCount = useMemo(
    () => Object.values(draft).reduce((n, v) => n + (v === 'ALL' ? 1 : v.length), 0) + loose.length,
    [draft, loose],
  )

  function apply() {
    const ids = [...loose]
    for (const [pid, v] of Object.entries(draft)) {
      if (v === 'ALL') ids.push(Number(pid))
      else ids.push(...v)
    }
    onChange(ids)
    setOpen(false)
  }

  function clearSelected(e) {
    e.preventDefault()
    e.stopPropagation()
    setDraft({})
    setLoose([])
    onChange([])
    setOpen(false)
  }

  // Trigger label: "Hà Nội (Tất cả)", "Hà Nội (3 phường/xã)", plus "+n" for extra provinces.
  const shortName = (name) => name.replace(/^Thành phố |^Tỉnh /, '')
  const triggerLabel = useMemo(() => {
    if (!value.length) return null
    if (provinces.length === 0) return m.location_filter_selected_locations({ count: value.length })
    const grouped = groupValue(value)
    const pids = Object.keys(grouped.draft)
    if (!pids.length) return m.location_filter_selected_locations({ count: value.length })
    const first = provinces.find((p) => p.id === Number(pids[0]))
    const d = grouped.draft[pids[0]]
    const detail = d === 'ALL' ? m.location_filter_all() : m.location_filter_ward_count({ count: d.length })
    const others = pids.length - 1 + (grouped.loose.length ? 1 : 0)
    return `${shortName(first.name)} (${detail})${others > 0 ? ` +${others}` : ''}`
  }, [value, provinces, wardsCache]) // eslint-disable-line react-hooks/exhaustive-deps

  const filteredProvinces = provinces.filter((p) =>
    p.name.toLowerCase().includes(provinceQuery.trim().toLowerCase()),
  )
  const activeWards = (wardsCache[activeId] || []).filter((w) =>
    w.name.toLowerCase().includes(wardQuery.trim().toLowerCase()),
  )
  const activeDraft = draft[activeId]
  const allWardsChecked = activeDraft === 'ALL'
  const someWardsChecked = Array.isArray(activeDraft) && activeDraft.length > 0

  const panel = (
    <div className="w-[640px] max-w-[calc(100vw-2rem)]">
      <div className="md:grid md:grid-cols-2 md:divide-x md:divide-gray-100">
        {/* Provinces */}
        <div className={`md:pr-3 ${wardView ? 'hidden md:block' : 'block'}`}>
          <SearchInput
            placeholder={m.location_filter_province_placeholder()}
            value={provinceQuery}
            onChange={setProvinceQuery}
            className="mb-2"
          />
          <ul className="h-80 overflow-auto pr-1">
            {filteredProvinces.map((p) => {
              const d = draft[p.id]
              return (
                <li
                  key={p.id}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded cursor-pointer ${
                    activeId === p.id ? 'bg-green-50' : 'hover:bg-gray-50'
                  }`}
                  onClick={() => {
                    toggleProvince(p.id)
                    openProvince(p.id)
                  }}
                >
                  <Checkbox
                    className="pointer-events-none"
                    tabIndex={-1}
                    checked={d === 'ALL'}
                    indeterminate={Array.isArray(d) && d.length > 0}
                  />
                  <span className="flex-1 truncate">{p.name}</span>
                  <ChevronRightIcon
                    aria-hidden
                    className="size-4 p-0.5 -m-0.5"
                    onClick={(e) => {
                      e.stopPropagation()
                      openProvince(p.id)
                    }}
                  />
                </li>
              )
            })}
          </ul>
        </div>

        {/* Wards of the active province */}
        <div className={`md:pl-3 ${wardView ? 'block' : 'hidden'} md:block`}>
          <button
            onClick={() => setWardView(false)}
            className="md:hidden flex items-center gap-1.5 mb-2 text-sm text-[var(--brand-primary)] cursor-pointer"
          >
            <ChevronLeftIcon aria-hidden className="size-3.5" /> {m.location_filter_provinces()}
          </button>
          <SearchInput
            placeholder={m.location_filter_ward_placeholder()}
            value={wardQuery}
            onChange={setWardQuery}
            className="mb-2"
            disabled={!activeId}
          />
          <ul className="h-80 overflow-auto pr-1">
            {!activeId ? (
              <li className="text-gray-400 px-3 py-2">{m.location_filter_pick_province()}</li>
            ) : loadingWards ? (
              <li className="px-3"><SkeletonText lines={7} /></li>
            ) : (
              <>
                <li
                  className="flex items-center gap-2.5 px-3 py-2 rounded cursor-pointer hover:bg-gray-50 font-medium"
                  onClick={() => toggleProvince(activeId)}
                >
                  <Checkbox
                    className="pointer-events-none"
                    tabIndex={-1}
                    checked={allWardsChecked}
                    indeterminate={someWardsChecked}
                  />
                  <span>{m.location_filter_all()}</span>
                </li>
                {activeWards.map((w) => (
                  <li
                    key={w.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded cursor-pointer hover:bg-gray-50"
                    onClick={() => toggleWard(activeId, w.id)}
                  >
                    <Checkbox
                      className="pointer-events-none"
                      tabIndex={-1}
                      checked={allWardsChecked || (Array.isArray(activeDraft) && activeDraft.includes(w.id))}
                    />
                    <span className="truncate">{w.name}</span>
                  </li>
                ))}
              </>
            )}
          </ul>
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
        <Button variant="link" onClick={() => { setDraft({}); setLoose([]) }} disabled={selectedCount === 0}>
          {m.location_filter_clear_all()}
        </Button>
        <div className="flex items-center gap-3">
          {selectedCount > 0 && <span className="text-gray-500">{m.location_filter_selected_count({ count: selectedCount })}</span>}
          <Button variant="primary" onClick={apply}>{m.location_filter_apply()}</Button>
        </div>
      </div>
    </div>
  )

  const trigger = (
    <button
      type="button"
      className={`w-full flex items-center gap-2 border rounded-xl px-3 text-left bg-white cursor-pointer transition-all group ${
        open
          ? 'border-[var(--brand-primary)] ring-2 ring-[var(--brand-primary)]/15'
          : 'border-gray-200 hover:border-[var(--brand-primary)]'
      } ${size === 'large' ? 'h-12 text-base' : 'h-8 text-sm'}`}
    >
      {/* Pin icon trên nền nhạt màu chủ đạo */}
      <span className="flex items-center justify-center w-6 h-6 rounded-md bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] text-sm shrink-0">
        <MapPinIcon aria-hidden />
      </span>

      {/* Label */}
      <span className={`flex-1 truncate font-medium ${displayLabel || triggerLabel ? 'text-gray-800' : 'text-gray-500'}`}>
        {displayLabel || triggerLabel || m.location_filter_placeholder()}
      </span>

      {value.length > 0 && (
        <span
          role="button"
          tabIndex={0}
          aria-label={m.location_filter_clear_label()}
          title={m.location_filter_clear_title()}
          onClick={clearSelected}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') clearSelected(e)
          }}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] text-gray-400 transition hover:bg-gray-100 hover:text-[var(--brand-primary)]"
        >
          <XIcon aria-hidden />
        </span>
      )}

      {/* Mũi tên xuống */}
      <span
        className={`shrink-0 flex items-center justify-center w-5 h-5 rounded-full transition-all ${
          open ? 'bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]' : 'text-gray-400 group-hover:text-[var(--brand-primary)]'
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    </button>
  )

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      width="auto"
      trigger={trigger}
    >
      {panel}
    </Popover>
  )
}
