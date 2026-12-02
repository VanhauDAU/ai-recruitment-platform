import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import BackupCodes from './BackupCodes'

const { triggerBlobDownload } = vi.hoisted(() => ({ triggerBlobDownload: vi.fn() }))
vi.mock('@/shared/lib/download-blob', () => ({ triggerBlobDownload }))

describe('BackupCodes', () => {
  it('downloads every code as a text file', async () => {
    render(<BackupCodes codes={['abcd-efgh', 'ijkm-npqr']} />)

    await userEvent.click(screen.getByRole('button', { name: 'Tải xuống (.txt)' }))

    const [blob, filename] = triggerBlobDownload.mock.calls[0]
    expect(filename).toBe('procv-admin-backup-codes.txt')
    const text = await blob.text()
    expect(text).toContain('abcd-efgh\nijkm-npqr')
  })
})
