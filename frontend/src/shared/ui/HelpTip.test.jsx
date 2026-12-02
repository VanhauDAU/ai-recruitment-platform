import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import HelpTip from './HelpTip'

describe('HelpTip', () => {
  it('explains on hover and on keyboard focus', async () => {
    const user = userEvent.setup()
    render(<p>Chi phí / hồ sơ<HelpTip label="Giải thích chi phí / hồ sơ">Đã chi ÷ số hồ sơ.</HelpTip></p>)

    const button = screen.getByRole('button', { name: 'Giải thích chi phí / hồ sơ' })
    await user.hover(button)
    // Popup Tooltip của Base UI không mang role="tooltip": kiểm tra nội dung hiện ra.
    expect(await screen.findByText('Đã chi ÷ số hồ sơ.')).toBeVisible()

    await user.unhover(button)
    await user.tab()
    expect(button).toHaveFocus()
  })
})
