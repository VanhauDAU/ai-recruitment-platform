import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { FormProvider } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { useAppForm } from '@/shared/lib/forms'
import { getEditorCompletion } from '../model/editor-completion'
import { EMPTY_FORM_VALUES } from '../model/editor-options'
import BlogEditorSidebar from './BlogEditorSidebar'

function Harness(props) {
  const form = useAppForm({ defaultValues: EMPTY_FORM_VALUES })
  return (
    <QueryClientProvider client={new QueryClient()}>
      <FormProvider {...form}>
        <BlogEditorSidebar allowedActions={[]} completion={getEditorCompletion({})} jobs={[]} tags={[]} values={{}} {...props} />
      </FormProvider>
    </QueryClientProvider>
  )
}

describe('BlogEditorSidebar', () => {
  it('imports the pasted thumbnail link and clears the input', async () => {
    const onImport = vi.fn().mockResolvedValue({})
    render(<Harness onImportThumbnail={onImport} />)
    const input = screen.getByLabelText('Đường dẫn ảnh đại diện')
    fireEvent.change(input, { target: { value: '  https://example.com/a.png ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Dùng link' }))

    expect(onImport).toHaveBeenCalledWith('https://example.com/a.png')
    await waitFor(() => expect(input.value).toBe(''))
  })

  it('keeps restore available on a read-only archived post', () => {
    const onAction = vi.fn()
    const post = { editorial_state: 'archived', editorial_state_label: 'Đã gỡ', author: { name: 'Biên tập viên' }, updated_at: '2026-07-27T08:00:00Z', history: [] }
    render(<Harness disabled post={post} slug="nghe-sales" allowedActions={['restore']} onAction={onAction} />)

    expect(screen.getByLabelText('Đường dẫn ảnh đại diện')).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Khôi phục về nháp' }))
    expect(onAction).toHaveBeenCalledWith('restore')
    expect(screen.getByText('/blog/nghe-sales')).toBeInTheDocument()
  })
})
