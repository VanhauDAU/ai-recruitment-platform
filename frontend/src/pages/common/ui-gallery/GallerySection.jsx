export default function GallerySection({ id, title, description, children }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-xl border border-line bg-surface">
      <header className="border-b border-line px-5 py-3">
        <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-fg-subtle">{description}</p>}
      </header>
      <div className="flex flex-col gap-5 p-5">{children}</div>
    </section>
  )
}

export function Row({ label, children }) {
  return (
    <div className="grid gap-2 md:grid-cols-[160px_minmax(0,1fr)] md:items-start">
      <div className="pt-2 text-[12.5px] font-medium text-fg-subtle">{label}</div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}
