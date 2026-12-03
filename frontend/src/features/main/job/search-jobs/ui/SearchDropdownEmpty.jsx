import { m } from '@/shared/config/i18n'

export default function SearchDropdownEmpty() {
  return <p className="py-8 text-center text-sm text-gray-400">{m.candidate_search_no_jobs()}</p>
}
