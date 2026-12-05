import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import JobListIntroVideo from './JobListIntroVideo'

describe('JobListIntroVideo', () => {
  it('chỉ tải iframe YouTube sau khi bấm phát', async () => {
    const { container } = render(<JobListIntroVideo />)
    expect(container.querySelector('iframe')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Phát video giới thiệu ProCV' }))

    expect(container.querySelector('iframe')?.getAttribute('src'))
      .toBe('https://www.youtube-nocookie.com/embed/fE5TAuLuezA?autoplay=1&rel=0')
  })
})
