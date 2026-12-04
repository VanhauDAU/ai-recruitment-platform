/** Giá trị đầu của phiếu chấm từ phiếu đã gửi (nếu có). */
export function scorecardDefaults(review) {
  return {
    recommendation: review?.recommendation || '',
    rating: review?.rating || 0,
    strengths: review?.strengths || '',
    concerns: review?.concerns || '',
  }
}

/** Dữ liệu gửi server: sao 0 nghĩa là không chấm sao. */
export function scorecardPayload(values) {
  return { ...values, rating: values.rating || null }
}
