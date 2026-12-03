const DEFAULT_HISTORY_LIMIT = 100

// Document là bất biến (mọi hàm sửa trong model đều tạo bản mới), nên lịch sử giữ
// tham chiếu thay vì JSON.stringify/parse cả CV ở mỗi lần gõ. Bên gọi tự bỏ qua
// lệnh không đổi gì (so chữ ký một lần).

export function createDocumentHistory() {
  return { past: [], future: [] }
}

export function recordDocumentCommand(history, before, after, label, limit = DEFAULT_HISTORY_LIMIT, options = {}) {
  if (before === after) return history
  const now = options.timestamp || Date.now()
  const previous = history.past.at(-1)
  if (options.coalesceKey && previous?.coalesceKey === options.coalesceKey && now - previous.timestamp <= (options.windowMs || 1000)) {
    const command = { ...previous, label, after, timestamp: now }
    return { past: [...history.past.slice(0, -1), command], future: [] }
  }
  const command = { label, before, after, coalesceKey: options.coalesceKey || null, timestamp: now }
  return { past: [...history.past, command].slice(-limit), future: [] }
}

export function undoDocumentCommand(history) {
  const command = history.past.at(-1)
  if (!command) return { history, document: null }
  return {
    document: command.before,
    history: { past: history.past.slice(0, -1), future: [command, ...history.future] },
  }
}

export function redoDocumentCommand(history) {
  const command = history.future[0]
  if (!command) return { history, document: null }
  return {
    document: command.after,
    history: { past: [...history.past, command], future: history.future.slice(1) },
  }
}
