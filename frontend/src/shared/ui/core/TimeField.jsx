import { Clock } from 'lucide-react'
import Input from './Input'

export default function TimeField({ value, onChange, step = 300, ...props }) {
  return (
    <Input
      type="time"
      step={step}
      prefix={<Clock aria-hidden />}
      value={value ?? ''}
      onChange={(event) => onChange?.(event.target.value)}
      {...props}
    />
  )
}
