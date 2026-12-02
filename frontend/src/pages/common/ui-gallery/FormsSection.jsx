import { Mail } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { useAppForm } from '@/shared/lib/forms'
import {
  Button, Checkbox, CheckboxGroup, ColorField, Combobox, DatePicker, DateRangePicker, Field, FileDrop, FormField,
  Input, NumberField, PasswordInput, RadioGroup, Rating, SearchInput, Segmented, Select, Switch, Textarea, TimeField,
} from '@/shared/ui/core'
import { message } from '@/shared/lib/toast'
import { CITY_OPTIONS, LEVEL_OPTIONS, SKILL_OPTIONS } from './gallery-data'
import GallerySection, { Row } from './GallerySection'

function DemoForm() {
  const form = useAppForm({ defaultValues: { title: '', email: '', salary_min: null, salary_max: null, city: '', agree: false } })
  const onSubmit = form.handleSubmit(async () => {
    await new Promise((resolve) => setTimeout(resolve, 800))
    message.success('Đã lưu tin tuyển dụng')
  })
  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="grid gap-4 md:grid-cols-2">
        <FormField name="title" label="Vị trí tuyển dụng" rules={{ required: 'Nhập vị trí tuyển dụng' }} className="md:col-span-2">
          <Input placeholder="VD: Lập trình viên Frontend" maxLength={120} />
        </FormField>
        <FormField name="email" label="Email nhận hồ sơ" description="Hồ sơ mới gửi về email này." rules={{ required: 'Nhập email', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Email không hợp lệ' } }}>
          <Input type="email" prefix={<Mail aria-hidden />} placeholder="tuyendung@congty.vn" />
        </FormField>
        <FormField name="city" label="Nơi làm việc" rules={{ required: 'Chọn nơi làm việc' }}>
          <Select options={CITY_OPTIONS} placeholder="Chọn tỉnh/thành" />
        </FormField>
        <FormField name="salary_min" label="Lương từ" optional>
          <NumberField suffix="triệu" min={0} placeholder="10" />
        </FormField>
        <FormField
          name="salary_max"
          label="Lương đến"
          optional
          rules={{ validate: (value, values) => !value || !values.salary_min || value >= values.salary_min || 'Mức tối đa phải lớn hơn mức tối thiểu' }}
        >
          <NumberField suffix="triệu" min={0} placeholder="20" />
        </FormField>
        <FormField name="agree" valueProp="checked" rules={{ required: 'Cần xác nhận trước khi đăng' }} className="md:col-span-2">
          <Checkbox>Tôi cam kết thông tin tin tuyển dụng là chính xác</Checkbox>
        </FormField>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end md:col-span-2">
          <Button onClick={() => form.reset()}>Làm lại</Button>
          <Button type="submit" variant="primary" loading={form.formState.isSubmitting}>Đăng tin</Button>
        </div>
      </form>
    </FormProvider>
  )
}

export default function FormsSection() {
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('hn')
  const [skills, setSkills] = useState(['React', 'Docker'])
  const [single, setSingle] = useState('')
  const [level, setLevel] = useState('employee')
  const [view, setView] = useState('list')
  const [checks, setChecks] = useState(['email'])
  const [on, setOn] = useState(true)
  const [date, setDate] = useState('2026-12-15')
  const [range, setRange] = useState({ from: '2026-12-01', to: '2026-12-31' })
  const [count, setCount] = useState(3)
  const [stars, setStars] = useState(4)
  const [color, setColor] = useState('#00b14f')
  const [time, setTime] = useState('09:30')
  return (
    <>
      <GallerySection id="form" title="Form hoàn chỉnh" description="react-hook-form + FormField: kiểm tra khi rời ô, lỗi từ server gán vào đúng ô.">
        <DemoForm />
      </GallerySection>
      <GallerySection id="inputs" title="Ô nhập">
        <Row label="Input / Search">
          <div className="w-72"><Input placeholder="Nhập tên công ty" /></div>
          <div className="w-72"><SearchInput value={search} onChange={setSearch} placeholder="Tìm theo tên, mã tin" /></div>
        </Row>
        <Row label="Cỡ sm / md / lg">
          <div className="w-48"><Input size="sm" placeholder="sm 32px" /></div>
          <div className="w-48"><Input placeholder="md 36px" /></div>
          <div className="w-48"><Input size="lg" placeholder="lg 40px" /></div>
        </Row>
        <Row label="Mật khẩu / tắt / lỗi">
          <div className="w-60"><PasswordInput defaultValue="matkhau123" /></div>
          <div className="w-60"><Input disabled value="Không sửa được" readOnly /></div>
          <div className="w-60"><Field error="Email không hợp lệ"><Input defaultValue="abc@" /></Field></div>
        </Row>
        <Row label="Textarea">
          <div className="w-full max-w-xl"><Textarea placeholder="Mô tả công việc…" maxLength={500} showCount defaultValue="Phát triển giao diện web cho hệ thống tuyển dụng." /></div>
        </Row>
        <Row label="Số / giờ / màu">
          <div className="w-44"><NumberField value={count} onChange={setCount} stepper min={0} max={20} /></div>
          <div className="w-44"><TimeField value={time} onChange={setTime} /></div>
          <div className="w-44"><ColorField value={color} onChange={setColor} /></div>
        </Row>
      </GallerySection>
      <GallerySection id="select" title="Chọn" description="Select cho danh sách ngắn; Combobox khi cần gõ để lọc (không dấu), chọn nhiều hoặc thêm tag.">
        <Row label="Select"><div className="w-64"><Select options={CITY_OPTIONS} value={city} onChange={setCity} /></div></Row>
        <Row label="Select có mô tả"><div className="w-64"><Select options={LEVEL_OPTIONS} value={level} onChange={setLevel} /></div></Row>
        <Row label="Combobox một giá trị"><div className="w-72"><Combobox options={CITY_OPTIONS} value={single} onChange={setSingle} placeholder="Gõ “ha noi”…" /></div></Row>
        <Row label="Combobox nhiều + tag"><div className="w-full max-w-md"><Combobox multiple creatable options={SKILL_OPTIONS} value={skills} onChange={setSkills} placeholder="Thêm kỹ năng" /></div></Row>
        <Row label="Ngày / khoảng ngày">
          <div className="w-52"><DatePicker value={date} onChange={setDate} allowClear min="2026-12-01" /></div>
          <div className="w-72"><DateRangePicker value={range} onChange={setRange} maxDays={91} /></div>
        </Row>
      </GallerySection>
      <GallerySection id="choices" title="Lựa chọn">
        <Row label="Checkbox"><CheckboxGroup direction="row" value={checks} onChange={setChecks} options={[{ value: 'email', label: 'Email' }, { value: 'sms', label: 'SMS' }, { value: 'zalo', label: 'Zalo', disabled: true }]} /></Row>
        <Row label="Radio"><RadioGroup direction="row" value={level} onChange={setLevel} options={LEVEL_OPTIONS.slice(0, 3)} /></Row>
        <Row label="Radio dạng thẻ">
          <div className="w-full max-w-2xl">
            <RadioGroup
              variant="card"
              value={level}
              onChange={setLevel}
              options={[
                { value: 'employee', label: 'Đăng tin thủ công', description: 'Tự điền từng mục của tin tuyển dụng.' },
                { value: 'lead', label: 'Tạo bằng AI', description: 'Mô tả ngắn, AI soạn bản nháp để bạn chỉnh.' },
              ]}
            />
          </div>
        </Row>
        <Row label="Switch"><Field label="Nhận email khi có hồ sơ mới" inline className="w-full max-w-md"><Switch checked={on} onChange={setOn} /></Field></Row>
        <Row label="Segmented">
          <Segmented value={view} onChange={setView} options={[{ value: 'list', label: 'Danh sách' }, { value: 'board', label: 'Bảng Kanban' }, { value: 'calendar', label: 'Lịch', count: 12 }]} />
        </Row>
        <Row label="Rating"><Rating value={stars} onChange={setStars} label="Đánh giá ứng viên" /><Rating value={3} readOnly /></Row>
        <Row label="FileDrop">
          <div className="w-full max-w-md">
            <FileDrop accept=".pdf,.png,.jpg" maxSizeMb={5} hint="PDF, PNG, JPG tối đa 5 MB" onFiles={(files) => message.success(`Đã chọn ${files[0].name}`)} onReject={(errors) => message.error(errors[0])} />
          </div>
        </Row>
      </GallerySection>
    </>
  )
}
