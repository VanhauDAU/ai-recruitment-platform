import { PhoneIcon, UserIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { getProvinces } from '@/entities/system/location'
import { m } from '@/shared/config/i18n'
import { isVietnameseMobile } from '@/shared/lib/phone'
import { Combobox, FormField, Input, RadioGroup } from '@/shared/ui/core'

const GENDER_OPTIONS = [
  { value: 'male', label: m.employer_account_info_gender_male() },
  { value: 'female', label: m.employer_account_info_gender_female() },
  { value: 'other', label: m.employer_account_gender_other() },
]

/** Thông tin người đăng ký NTD (trong `FormProvider` của form đăng ký/hoàn thiện hồ sơ). */
export default function EmployerRegistrationFields() {
  const provincesQuery = useQuery({ queryKey: ['locations', 'provinces'], queryFn: getProvinces, staleTime: 10 * 60 * 1000 })
  const provinces = provincesQuery.data || []
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <FormField
        name="full_name"
        label={m.employer_account_info_full_name()}
        rules={{
          required: m.employer_account_reg_fields_full_name_required(),
          minLength: { value: 2, message: m.employer_account_reg_fields_full_name_min() },
        }}
      >
        <Input size="lg" autoFocus prefix={<UserIcon aria-hidden />} placeholder={m.employer_account_reg_fields_full_name_placeholder()} />
      </FormField>
      <FormField name="gender" label={m.employer_account_info_gender()} group rules={{ required: m.employer_account_reg_fields_gender_required() }}>
        <RadioGroup direction="row" options={GENDER_OPTIONS} />
      </FormField>
      <FormField
        name="contact_phone"
        label={m.employer_account_reg_fields_phone()}
        rules={{
          required: m.employer_account_reg_fields_phone_required(),
          validate: (value) => isVietnameseMobile(value) || m.employer_account_reg_fields_phone_invalid(),
        }}
      >
        <Input size="lg" prefix={<PhoneIcon aria-hidden />} inputMode="tel" autoComplete="tel" placeholder="0912 345 678" />
      </FormField>
      <FormField name="work_location" label={m.employer_account_reg_fields_location()} rules={{ required: m.employer_account_reg_fields_location_required() }}>
        <Combobox
          size="lg"
          loading={provincesQuery.isLoading}
          placeholder={m.employer_account_reg_fields_location_placeholder()}
          options={provinces.map((item) => ({ value: item.id, label: item.name }))}
        />
      </FormField>
    </div>
  )
}
