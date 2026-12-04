import { DayPicker } from 'react-day-picker'
import { enUS, vi } from 'react-day-picker/locale'
import 'react-day-picker/style.css'
import { getLocale } from '@/shared/config/i18n'
import './calendar.css'

export default function Calendar(props) {
  return <DayPicker locale={getLocale() === 'en' ? enUS : vi} weekStartsOn={1} className="ds-calendar" {...props} />
}
