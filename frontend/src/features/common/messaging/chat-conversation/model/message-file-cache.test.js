import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearMessageFileCache,
  peekMessageFileUrl,
  retainMessageFileUrl,
} from './message-file-cache'

const getMessageFile = vi.fn()

vi.mock('@/entities/messaging/conversation', () => ({
  getMessageFile: (...args) => getMessageFile(...args),
}))

describe('message-file-cache', () => {
  beforeEach(() => {
    let seq = 0
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => `blob:msg-${++seq}`),
      revokeObjectURL: vi.fn(),
    })
    getMessageFile.mockReset()
    clearMessageFileCache()
  })

  afterEach(() => {
    clearMessageFileCache()
    vi.unstubAllGlobals()
  })

  it('deduplicates concurrent requests for the same file and serves subsequent reads from memory', async () => {
    let resolveBlob
    getMessageFile.mockReturnValueOnce(new Promise((resolve) => { resolveBlob = resolve }))

    const first = retainMessageFileUrl('employer', 'cnv_1', 'msg_1')
    const second = retainMessageFileUrl('employer', 'cnv_1', 'msg_1')

    expect(getMessageFile).toHaveBeenCalledTimes(1)
    resolveBlob(new Blob(['img']))

    const [url1, url2] = await Promise.all([first.promise, second.promise])
    expect(url1).toBe('blob:msg-1')
    expect(url2).toBe('blob:msg-1')

    first.release()
    second.release()

    // Kept warm in LRU cache even after unmount
    expect(peekMessageFileUrl('employer', 'cnv_1', 'msg_1')).toBe('blob:msg-1')
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  })
})
