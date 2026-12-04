import api from '@/shared/api/client'

export async function searchCandidates(params) {
  const { data } = await api.get('/employer/candidate-search/', { params })
  return data
}

export async function getCandidateSearchDetail(ref, jobPublicId) {
  const { data } = await api.get(`/employer/candidate-search/${ref}/`, { params: { job: jobPublicId } })
  return data
}

export async function inviteSearchCandidate(ref, jobPublicId) {
  await api.post(`/employer/candidate-search/${ref}/invite/`, { job: jobPublicId })
}
