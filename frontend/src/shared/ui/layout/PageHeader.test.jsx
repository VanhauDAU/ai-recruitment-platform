import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { m } from '@/shared/config/i18n'
import PageHeader from './PageHeader'

describe('PageHeader', () => {
  it('opens the page explanation from the help button next to the title', async () => {
    const user = userEvent.setup()
    render(<PageHeader title="Chiến dịch" help={['Gom nhiều tin tuyển dụng.', 'Có link theo dõi từng kênh.']} />)

    await user.click(screen.getByRole('button', { name: m.ui_page_help_label() }))

    expect(await screen.findByText('Gom nhiều tin tuyển dụng.')).toBeVisible()
    expect(screen.getByText('Có link theo dõi từng kênh.')).toBeVisible()
  })

  it('renders no help button without help', () => {
    render(<PageHeader title="Chiến dịch" />)
    expect(screen.queryByRole('button', { name: m.ui_page_help_label() })).not.toBeInTheDocument()
  })
})
