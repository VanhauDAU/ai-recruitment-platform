import { useQuery } from '@tanstack/react-query'
import { getApplicationRules } from '../api/application.api'
import { applicationKeys } from '../api/application.keys'

export function useApplicationRules() {
  return useQuery({
    queryKey: applicationKeys.rules,
    queryFn: getApplicationRules,
    staleTime: Infinity,
  }).data
}
