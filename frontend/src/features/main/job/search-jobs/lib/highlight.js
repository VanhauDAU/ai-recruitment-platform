// Bỏ dấu từng ký tự (giữ nguyên độ dài) để vị trí khớp trên chuỗi đã bỏ dấu
// trùng vị trí trên chuỗi gốc: "ke toan" tô đậm được "Kế Toán".
function foldChar(char) {
  if (char === 'đ' || char === 'Đ') return 'd'
  return (char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() || char).charAt(0)
}

const fold = (text) => Array.from(text, foldChar).join('')

/** Tách `text` thành các đoạn `{ text, match }` theo mọi từ của `query`, không phân biệt dấu. */
export function highlightParts(text, query) {
  const chars = Array.from(text || '')
  const folded = fold(chars.join(''))
  const marked = new Array(chars.length).fill(false)
  for (const token of fold(query || '').split(/\s+/).filter(Boolean)) {
    let index = folded.indexOf(token)
    while (index !== -1) {
      marked.fill(true, index, index + token.length)
      index = folded.indexOf(token, index + token.length)
    }
  }
  const parts = []
  chars.forEach((char, index) => {
    const last = parts[parts.length - 1]
    if (last && last.match === marked[index]) last.text += char
    else parts.push({ text: char, match: marked[index] })
  })
  return parts
}
