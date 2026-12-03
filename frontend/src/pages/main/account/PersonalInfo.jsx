import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CameraIcon, UserIcon } from 'lucide-react'
import { Avatar, Button, DatePicker, Form, Input } from 'antd'
import dayjs from '@/shared/lib/dayjs'
import { AvatarEditorModal, updateProfile } from '@/features/common/account/edit-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useSession } from '@/entities/account/session'
import { candidateProfileKeys, getCandidateProfile, updateCandidateProfile } from '@/entities/account/candidate-profile'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { SkeletonBlock } from '@/shared/ui/core'

// Số điện thoại VN: 0 hoặc +84 rồi 9-10 chữ số (khớp validate backend).
const PHONE_PATTERN = /^(0|\+84)\d{9,10}$/
// Khớp validate backend (apps/candidates/api/serializers/profile.py).
const MIN_AGE = 15
const BIO_MAX_LENGTH = 1000
const DATE_FORMAT = 'DD/MM/YYYY'
const FIELD_NAMES = ['full_name', 'phone', 'date_of_birth', 'bio']

const label = (text, required = false) => (
  <span className="text-sm font-semibold text-slate-800">
    {text} {required && <span className="text-red-500">*</span>}
  </span>
)

// Chặn ngày tương lai và người chưa đủ 15 tuổi ngay trên lịch.
const disabledBirthDate = (date) => date && date.isAfter(dayjs().subtract(MIN_AGE, 'year'), 'day')

// Trang "Thông tin cá nhân": họ tên + SĐT lưu vào tài khoản (/auth/me/), ngày sinh +
// giới thiệu lưu vào hồ sơ ứng viên (/candidate/profile/); email khoá (đổi email đi qua
// luồng xác thực riêng). Card trắng trên nền xám của layout.
export default function PersonalInfo() {
  const { user, setCurrentUser } = useSession()
  const queryClient = useQueryClient()
  const profileQuery = useQuery({ queryKey: candidateProfileKeys.me, queryFn: getCandidateProfile })
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)

  async function handleSave(values) {
    setSaving(true)
    try {
      const [updatedUser, updatedProfile] = await Promise.all([
        updateProfile({ full_name: values.full_name.trim(), phone: (values.phone || '').trim() }),
        updateCandidateProfile({
          date_of_birth: values.date_of_birth ? values.date_of_birth.format('YYYY-MM-DD') : null,
          bio: (values.bio || '').trim(),
        }),
      ])
      setCurrentUser(updatedUser)
      queryClient.setQueryData(candidateProfileKeys.me, updatedProfile)
      form.setFieldsValue({ full_name: updatedUser.full_name, phone: updatedUser.phone, bio: updatedProfile.bio })
      message.success('Đã lưu thông tin cá nhân.')
    } catch (error) {
      // Ưu tiên gắn lỗi vào đúng ô nếu backend trả lỗi theo field.
      const fieldErrors = error?.response?.data
      if (fieldErrors && typeof fieldErrors === 'object' && !Array.isArray(fieldErrors)) {
        const entries = Object.entries(fieldErrors).filter(([name]) => FIELD_NAMES.includes(name))
        if (entries.length) {
          form.setFields(entries.map(([name, errs]) => ({ name, errors: [].concat(errs) })))
          return
        }
      }
      message.error(getApiErrorMessage(error, 'Không lưu được thông tin. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  const profile = profileQuery.data

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-4">
        <Avatar size={64} src={user?.avatar_url || undefined} icon={<UserIcon />} />
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-slate-900 sm:text-xl">{m.candidate_personal_info_title()}</h1>
          <Button size="small" type="link" className="!px-0" icon={<CameraIcon />} onClick={() => setAvatarOpen(true)}>
            Đổi ảnh đại diện
          </Button>
          <span className="ml-2 text-xs text-slate-500">JPG, PNG, WebP ≤ 5 MB</span>
        </div>
      </div>
      <AvatarEditorModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />

      {profileQuery.isPending ? (
        <SkeletonBlock rows={5} className="mt-6" />
      ) : profileQuery.isError ? (
        // Không hiện form khi chưa đọc được hồ sơ: lưu lúc đó sẽ xoá ngày sinh/giới thiệu đang có.
        <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          {m.candidate_personal_info_load_error()}
          <Button onClick={() => profileQuery.refetch()}>{m.candidate_personal_info_retry()}</Button>
        </div>
      ) : (
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{
            full_name: user?.full_name || '',
            phone: user?.phone || '',
            date_of_birth: profile?.date_of_birth ? dayjs(profile.date_of_birth) : null,
            bio: profile?.bio || '',
          }}
          onFinish={handleSave}
          className="mt-5 grid gap-x-4 sm:grid-cols-2"
        >
          <Form.Item
            name="full_name"
            label={label('Họ và tên', true)}
            rules={[
              { required: true, whitespace: true, message: 'Vui lòng nhập họ và tên.' },
              { min: 2, message: 'Họ và tên cần ít nhất 2 ký tự.' },
              { max: 255, message: 'Họ và tên quá dài.' },
            ]}
          >
            <Input placeholder="Nhập họ và tên" allowClear />
          </Form.Item>

          <Form.Item name="date_of_birth" label={label(m.candidate_personal_info_dob())}>
            <DatePicker
              className="w-full"
              format={DATE_FORMAT}
              placeholder="DD/MM/YYYY"
              disabledDate={disabledBirthDate}
              defaultPickerValue={dayjs().subtract(22, 'year')}
            />
          </Form.Item>

          <Form.Item
            name="phone"
            label={label('Số điện thoại')}
            rules={[{ pattern: PHONE_PATTERN, message: 'Số điện thoại không hợp lệ (VD: 0912345678).' }]}
          >
            <Input placeholder="Nhập số điện thoại" inputMode="tel" allowClear />
          </Form.Item>

          <Form.Item label={label('Email')} tooltip="Email dùng để đăng nhập, không đổi được tại đây.">
            <Input value={user?.email || ''} disabled />
          </Form.Item>

          <Form.Item name="bio" label={label(m.candidate_personal_info_bio())} className="sm:col-span-2">
            <Input.TextArea
              autoSize={{ minRows: 3, maxRows: 8 }}
              maxLength={BIO_MAX_LENGTH}
              showCount
              placeholder={m.candidate_personal_info_bio_placeholder()}
            />
          </Form.Item>

          <Form.Item className="!mb-0 text-right sm:col-span-2">
            <Button type="primary" htmlType="submit" loading={saving}>
              Lưu thông tin
            </Button>
          </Form.Item>
        </Form>
      )}
    </section>
  )
}
