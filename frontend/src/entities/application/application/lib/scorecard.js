export function scorecardDefaults(review) {
  return {
    recommendation: review?.recommendation || '',
    rating: review?.rating || 0,
    strengths: review?.strengths || '',
    concerns: review?.concerns || '',
  }
}

export function scorecardPayload(values) {
  return { ...values, rating: values.rating || null }
}
