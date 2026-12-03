import { Bell, Copy, Ellipsis, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { message } from '@/shared/lib/toast'
import ConfirmActionModal from '@/shared/ui/confirm-action/ConfirmActionModal'
import {
  Badge, Button, DescriptionList, Dialog, Field, IconButton, Input, Lightbox, Menu, Popover, Select, Sheet,
  Tabs, Textarea, Tooltip,
} from '@/shared/ui/core'
import { CITY_OPTIONS, IMAGES } from './gallery-data'
import GallerySection, { Row } from './GallerySection'

export default function OverlaySection() {
  const [dialog, setDialog] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [sideSheet, setSideSheet] = useState(null)
  const [image, setImage] = useState(null)
  const [tab, setTab] = useState('info')
  return (
    <GallerySection id="overlays" title="Lớp nổi" description="Dialog thành bottom sheet dưới 640px; Sheet trượt từ phải để xem chi tiết không rời danh sách, từ trái cho menu, từ đáy cho tấm thao tác trên điện thoại.">
      <Row label="Hộp thoại">
        <Button onClick={() => setDialog(true)}>Mở Dialog có form</Button>
        <Button danger onClick={() => setConfirm(true)}>Xác nhận xóa</Button>
        <Button onClick={() => setSheet(true)}>Mở Sheet chi tiết</Button>
        <Button onClick={() => setSideSheet('left')}>Sheet trái</Button>
        <Button onClick={() => setSideSheet('bottom')}>Sheet đáy</Button>
        <Button variant="ghost" onClick={() => setImage(0)}>Xem ảnh (Lightbox)</Button>
      </Row>
      <Row label="Popover / Menu / Tooltip">
        <Popover trigger={<Button icon={<Bell aria-hidden />}>Thông báo</Button>} title="Thông báo mới">
          <p className="text-[13.5px] text-fg-muted">Bạn có 3 hồ sơ mới cho tin “Lập trình viên Frontend”.</p>
        </Popover>
        <Menu
          trigger={<IconButton label="Thao tác khác" variant="secondary"><Ellipsis aria-hidden /></IconButton>}
          items={[
            { key: 'edit', label: 'Sửa tin', icon: <Pencil aria-hidden />, onSelect: () => message.info('Sửa tin') },
            { key: 'copy', label: 'Nhân bản', icon: <Copy aria-hidden />, onSelect: () => message.info('Đã nhân bản') },
            { key: 'view', label: 'Xem trang tin', icon: <ExternalLink aria-hidden />, href: 'https://procv.site' },
            { type: 'separator' },
            { key: 'delete', label: 'Xóa tin', icon: <Trash2 aria-hidden />, danger: true, onSelect: () => setConfirm(true) },
          ]}
        />
        <Tooltip content="Số hồ sơ chưa xem trong 24 giờ qua"><Button variant="ghost">Rê chuột vào đây</Button></Tooltip>
      </Row>
      <Dialog
        open={dialog}
        onClose={() => setDialog(false)}
        title="Mời phỏng vấn"
        description="Ứng viên nhận lời mời qua email và ProCV Connect."
        footer={<><Button onClick={() => setDialog(false)}>Hủy</Button><Button variant="primary" onClick={() => setDialog(false)}>Gửi lời mời</Button></>}
      >
        <div className="flex flex-col gap-4">
          <Field label="Địa điểm" required><Select options={CITY_OPTIONS} value="hn" onChange={() => {}} /></Field>
          <Field label="Người phỏng vấn"><Input defaultValue="Trần Thị Bích" /></Field>
          <Field label="Lời nhắn" optional><Textarea rows={3} /></Field>
        </div>
      </Dialog>
      <ConfirmActionModal
        open={confirm}
        danger
        title="Xóa tin “Kế toán tổng hợp”?"
        description="Tin và 12 hồ sơ ứng tuyển sẽ bị xóa vĩnh viễn, không thể hoàn tác."
        confirmText="Xóa tin"
        onCancel={() => setConfirm(false)}
        onConfirm={() => setConfirm(false)}
      />
      <Sheet open={Boolean(sideSheet)} side={sideSheet ?? 'right'} flush={sideSheet === 'bottom'} onClose={() => setSideSheet(null)} title={sideSheet === 'left' ? 'Menu' : 'Chia sẻ tin'}>
        <p className="p-4 text-[13.5px] text-fg-muted">Nội dung cao theo nhu cầu; tấm đáy tối đa 85% chiều cao màn hình.</p>
      </Sheet>
      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        size="md"
        title="Nguyễn Văn An"
        description="Ứng tuyển Lập trình viên Frontend · 2 ngày trước"
        actions={<Badge tone="info">Phỏng vấn</Badge>}
        footer={<><Button>Từ chối</Button><Button variant="primary">Mời phỏng vấn</Button></>}
      >
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            {
              value: 'info',
              label: 'Thông tin',
              content: (
                <div className="pt-4">
                  <DescriptionList columns={2} items={[{ label: 'Email', value: 'an.nguyen@gmail.com' }, { label: 'Điện thoại', value: '0912 345 678' }, { label: 'Kinh nghiệm', value: '3 năm' }, { label: 'Mức lương mong muốn', value: '20 triệu' }]} />
                </div>
              ),
            },
            { value: 'ai', label: 'Đánh giá AI', count: 86, content: <p className="pt-4 text-fg-muted">Độ phù hợp 86%.</p> },
            { value: 'notes', label: 'Ghi chú', count: 2, content: <p className="pt-4 text-fg-muted">Chưa có ghi chú.</p> },
          ]}
        />
      </Sheet>
      <Lightbox images={IMAGES} index={image} onIndexChange={setImage} onClose={() => setImage(null)} />
    </GallerySection>
  )
}
