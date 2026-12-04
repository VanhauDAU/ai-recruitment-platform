export function buildJobListTitle({ count, contextLabel, loading }) {
  const resultLabel = loading ? 'việc làm' : `${count} việc làm`

  return ['Tuyển dụng', resultLabel, contextLabel, 'mới nhất'].filter(Boolean).join(' ')
}

export function buildJobDetailTitle({ title, companyName }) {
  const position = String(title || '').trim()
  const heading = /^tuyển\s/i.test(position) ? position : `Tuyển ${position}`
  return companyName ? `${heading} - ${companyName}` : heading
}
