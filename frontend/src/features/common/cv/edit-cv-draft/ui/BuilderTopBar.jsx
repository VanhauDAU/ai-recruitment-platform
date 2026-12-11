import { ArrowLeftIcon, DownloadIcon, EllipsisVerticalIcon, EyeIcon, FileTextIcon, Redo2Icon, SaveIcon, Undo2Icon } from 'lucide-react'
import { ACCOUNT_ROOT } from '@/entities/account/account'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { useSmartBack } from '@/shared/hooks/use-smart-back'
import { untitledCvTitle } from '@/entities/cv/cv'
import InlineText from './canvas/InlineText'
import EditorSaveState from './EditorSaveState'
import { m } from '@/shared/config/i18n'
import { Button, Menu } from '@/shared/ui/core'

export default function BuilderTopBar({ editor, onPreview, onSave }) {
  const leave = useSmartBack(`${ACCOUNT_ROOT}/cv-cua-toi`)
  const phone = useMediaQuery('(max-width: 639.98px)')
  return <header aria-label="Thanh hành động CV" className="z-40 flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2 sm:gap-3 sm:px-3 md:px-5">
    <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
      <Button variant="ghost" aria-label={m.ui_back()} icon={<ArrowLeftIcon />} onClick={leave} className="shrink-0 lg:hidden" />
      <span className="hidden shrink-0 lg:block"><FileTextIcon className="text-lg" /></span>
      <InlineText value={editor.cv.title || untitledCvTitle()} placeholder={untitledCvTitle()} ariaLabel="Tên CV" className="w-full min-w-0 truncate rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-sm font-extrabold text-slate-800 transition hover:border-emerald-300 hover:bg-white focus:border-emerald-500 sm:w-[min(36vw,30rem)] sm:min-w-64 sm:px-3 sm:text-lg md:text-xl" onCommit={(title) => editor.rename(title || untitledCvTitle())} registerPendingEdit={editor.registerPendingEdit} />
    </div>
    <div className="flex shrink-0 items-center sm:gap-1.5">
      <span className="hidden md:block"><EditorSaveState compact phase={editor.phase} savedAt={editor.savedAt} /></span>
      <Button variant="ghost" aria-label="Hoàn tác" icon={<Undo2Icon />} disabled={!editor.canUndo || editor.phase === 'conflict'} onClick={editor.undo} />
      <Button variant="ghost" aria-label="Làm lại" icon={<Redo2Icon />} disabled={!editor.canRedo || editor.phase === 'conflict'} onClick={editor.redo} />
      <Button aria-label={m.common_cv_preview()} icon={<EyeIcon />} onClick={onPreview} className="rounded-full max-sm:!hidden"><span>{m.common_cv_preview()}</span></Button>
      <Button aria-label="Lưu CV" variant="primary" shape="round" icon={<SaveIcon />} loading={editor.phase === 'saving'} disabled={editor.phase === 'conflict'} onClick={onSave}>Lưu<span className="max-sm:!hidden"> CV</span></Button>
      <Menu
        align="start"
        items={[phone && { key: 'preview', label: m.common_cv_preview(), icon: <EyeIcon />, onSelect: onPreview }, editor.phase === 'saved'
          ? { key: 'export', label: 'Xuất PDF', icon: <DownloadIcon />, to: `/cv/${editor.cv.public_id}/xem` }
          : { key: 'export', label: m.common_cv_export_save_first(), description: m.common_cv_export_from_saved(), icon: <DownloadIcon />, disabled: editor.phase === 'conflict', onSelect: onSave }]}
        trigger={<Button variant="ghost" aria-label="Thao tác khác" icon={<EllipsisVerticalIcon />} />}
      />
    </div>
  </header>
}
