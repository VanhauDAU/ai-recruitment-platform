import { XIcon } from 'lucide-react'

export default function ToolPanel({ title, children, onClose, fullHeight = false }) {
  return <section className={`grid min-h-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-white ${fullHeight ? 'h-full' : ''}`}>
    <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-slate-100 px-4">
      <h2 className="text-[15px] font-extrabold text-slate-800">{title}</h2>
      <button type="button" aria-label="Đóng bảng công cụ" onClick={onClose} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"><XIcon /></button>
    </header>
    <div className="min-h-0 overflow-y-auto p-4">{children}</div>
  </section>
}
