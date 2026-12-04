import api from '@/shared/api/client'

const ANALYSES_PATH = '/candidate/matching/analyses/'

export async function requestJobFit({ jobSlug, cvPublicId }) {
  const { data } = await api.post(ANALYSES_PATH, { job: jobSlug, cv: cvPublicId })
  return data
}

export async function getJobFit(publicId) {
  const { data } = await api.get(`${ANALYSES_PATH}${publicId}/`)
  return data
}

export async function listJobFits(jobSlug) {
  const { data } = await api.get(ANALYSES_PATH, { params: { job: jobSlug } })
  return Array.isArray(data) ? data : []
}
