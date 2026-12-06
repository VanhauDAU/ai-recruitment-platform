import { fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import ConversationHeader from './ConversationHeader'

const conversation = {
  public_id: 'c1',
  counterpart: { name: 'Connect Co', avatar_url: null },
  job: { title: 'Frontend Engineer' },
}

describe('ConversationHeader counterpart avatar action', () => {
  it('links to the company page when given a route action', () => {
    const { getByRole } = render(
      <MemoryRouter>
        <ConversationHeader
          conversation={conversation}
          counterpartAction={{ to: '/cong-ty/connect-co', label: 'Xem trang công ty Connect Co' }}
        />
      </MemoryRouter>,
    )

    const link = getByRole('link', { name: 'Xem trang công ty Connect Co' })
    expect(link.getAttribute('href')).toBe('/cong-ty/connect-co')
  })

  it('triggers profile callback when given a click action', () => {
    const onClick = vi.fn()
    const { getByRole } = render(
      <MemoryRouter>
        <ConversationHeader
          conversation={conversation}
          counterpartAction={{ onClick, label: 'Xem hồ sơ Nguyễn Văn A' }}
        />
      </MemoryRouter>,
    )

    fireEvent.click(getByRole('button', { name: 'Xem hồ sơ Nguyễn Văn A' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('renders a non-interactive avatar when no action is provided', () => {
    const { queryByRole } = render(
      <MemoryRouter>
        <ConversationHeader conversation={conversation} />
      </MemoryRouter>,
    )

    expect(queryByRole('link')).toBeNull()
    expect(queryByRole('button')).toBeNull()
  })

  it('displays online indicator and active text when counterpart is online', () => {
    const { getByText, getByLabelText } = render(
      <MemoryRouter>
        <ConversationHeader
          conversation={{
            ...conversation,
            counterpart: { ...conversation.counterpart, online: true },
          }}
        />
      </MemoryRouter>,
    )

    expect(getByLabelText(/đang hoạt động|active now/i)).toBeTruthy()
    expect(getByText(/đang hoạt động|active now/i)).toBeTruthy()
  })
})
