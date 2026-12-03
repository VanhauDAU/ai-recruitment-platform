import { MinusIcon, PlusIcon, ShrinkIcon } from 'lucide-react'
import { Button } from '@/shared/ui/core'

export default function CanvasZoomControls({ zoom, onIn, onOut, onFit }) {
  return <div className="fixed bottom-20 right-3 z-40 flex w-fit items-center gap-0.5 rounded-full border border-slate-200 bg-white p-1 shadow-lg lg:bottom-5 lg:right-5"><Button className="ds-btn--icon" size="xs" variant="ghost" shape="round" aria-label="Thu nhỏ" icon={<MinusIcon />} onClick={onOut} /><span className="w-11 text-center text-xs font-bold text-slate-600">{Math.round(zoom * 100)}%</span><Button className="ds-btn--icon" size="xs" variant="ghost" shape="round" aria-label="Phóng to" icon={<PlusIcon />} onClick={onIn} /><Button className="ds-btn--icon" size="xs" variant="ghost" shape="round" aria-label="Vừa khung" icon={<ShrinkIcon />} onClick={onFit} /></div>
}
