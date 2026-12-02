import {
  BellIcon,
  CircleCheckIcon,
  InfoIcon,
  LockIcon,
  MegaphoneIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TriangleAlertIcon,
  WrenchIcon,
} from 'lucide-react'
import { ANNOUNCEMENT_ICONS } from '@/entities/content/announcement'

const ICONS = {
  [ANNOUNCEMENT_ICONS.ALERT_TRIANGLE]: TriangleAlertIcon,
  [ANNOUNCEMENT_ICONS.BELL]: BellIcon,
  [ANNOUNCEMENT_ICONS.CHECK_CIRCLE]: CircleCheckIcon,
  [ANNOUNCEMENT_ICONS.INFO]: InfoIcon,
  [ANNOUNCEMENT_ICONS.LOCK]: LockIcon,
  [ANNOUNCEMENT_ICONS.MEGAPHONE]: MegaphoneIcon,
  [ANNOUNCEMENT_ICONS.SHIELD]: ShieldCheckIcon,
  [ANNOUNCEMENT_ICONS.SPARKLES]: SparklesIcon,
  [ANNOUNCEMENT_ICONS.WRENCH]: WrenchIcon,
}

export default function AnnouncementIcon({ name }) {
  const Icon = ICONS[name] || InfoIcon
  return <Icon aria-hidden />
}
