import api from '@/shared/api/client'

export async function getCvExtractedProfile(cvPublicId) {
  const { data } = await api.get(`/candidate/matching/cv-profiles/${cvPublicId}/`)
  return data
}
