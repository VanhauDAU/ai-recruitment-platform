import api from '@/shared/api/client'

export async function createCvFromTemplate(payload, { idempotencyKey } = {}) {
  const config = idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined
  const { data } = await api.post('/candidate/cvs/', payload, config)
  return data
}
