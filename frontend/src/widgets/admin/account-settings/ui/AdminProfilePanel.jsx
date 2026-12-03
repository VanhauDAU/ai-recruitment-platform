import { useMutation } from '@tanstack/react-query'
import { CameraIcon, UserIcon } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { adminTierLabel } from '@/entities/account/admin-account'
import { useSession } from '@/entities/account/session'
import { AvatarEditorModal, updateProfile } from '@/features/common/account/edit-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Avatar, Badge, Button, DescriptionList, FormField, Input } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

/** Ảnh đại diện, họ tên/số điện thoại và tài khoản đăng nhập (chỉ xem) của quản trị viên đang đăng nhập. */
export default function AdminProfilePanel() {
  const { user, setCurrentUser } = useSession()
  const [avatarOpen, setAvatarOpen] = useState(false)
  const form = useAppForm({ defaultValues: { full_name: user?.full_name || '', phone: user?.phone || '' } })
  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (data) => {
      setCurrentUser(data)
      message.success('Đã cập nhật thông tin tài khoản.')
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, 'Không thể cập nhật thông tin.'))
    },
  })

  return (
    <div className="grid gap-4">
      <Panel title="Ảnh đại diện">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar size={72} src={user?.avatar_url || undefined} name={user?.full_name} icon={<UserIcon aria-hidden />} />
          <div className="grid gap-1">
            <Button icon={<CameraIcon aria-hidden />} onClick={() => setAvatarOpen(true)}>Đổi ảnh đại diện</Button>
            <p className="m-0 text-xs text-fg-muted">JPG, PNG hoặc WebP, tối đa 5 MB.</p>
          </div>
        </div>
        <AvatarEditorModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />
      </Panel>

      <Panel title="Thông tin liên hệ">
        <FormProvider {...form}>
          <form noValidate className="grid max-w-xl gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
            <FormField
              name="full_name"
              label="Họ và tên"
              description="Tên này hiển thị trên thanh điều hướng và trong nhật ký thao tác."
              rules={{ maxLength: { value: 255, message: 'Họ tên tối đa 255 ký tự.' } }}
            >
              <Input placeholder="Nguyễn Văn A" />
            </FormField>
            <FormField
              name="phone"
              label="Số điện thoại"
              rules={{ pattern: { value: /^[0-9+\-\s]{0,20}$/, message: 'Số điện thoại không hợp lệ.' } }}
            >
              <Input inputMode="tel" placeholder="0901234567" />
            </FormField>
            <div>
              <Button type="submit" variant="primary" loading={save.isPending}>Lưu thay đổi</Button>
            </div>
          </form>
        </FormProvider>
      </Panel>

      <Panel title="Tài khoản đăng nhập" description="Email đăng nhập không đổi được tại đây. Liên hệ quản trị hệ thống (superuser) nếu cần thay đổi.">
        <DescriptionList
          columns={2}
          items={[
            {
              key: 'email',
              label: 'Email',
              value: (
                <span className="inline-flex flex-wrap items-center gap-2 break-all">
                  {user?.email}
                  {user?.email_verified
                    ? <Badge tone="success">Đã xác minh</Badge>
                    : <Badge tone="warning">Chưa xác minh</Badge>}
                </span>
              ),
            },
            { key: 'tier', label: 'Vai trò', value: adminTierLabel(user?.admin_access) },
          ]}
        />
      </Panel>
    </div>
  )
}
