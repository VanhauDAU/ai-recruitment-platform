import ShareButtons from '@/shared/ui/ShareButtons'

const RAIL_POSITION = { left: 'max(1rem, calc(50vw - 40rem))' }

export default function JobShareRail() {
  return (
    <div
      className="fixed top-56 z-20 hidden flex-col gap-2 xl:flex"
      style={RAIL_POSITION}
      aria-label="Chia sẻ việc làm"
    >
      <ShareButtons copiedMessage="Đã sao chép đường dẫn việc làm." />
    </div>
  )
}
