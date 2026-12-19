import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ApplicationStatusBadge from './ApplicationStatusBadge'
import CandidateCell from './CandidateCell'

describe('application entity UI', () => {
  it('shows the recruiter label with the status tone', () => {
    render(<ApplicationStatusBadge status="interviewed" />)
    expect(screen.getByText('Phỏng vấn').closest('.ds-badge')).toHaveClass('ds-badge--progress')
  })

  it('falls back to the raw code for an unknown status', () => {
    render(<ApplicationStatusBadge status="mystery" variant="dot" />)
    expect(screen.getByText('mystery')).toBeInTheDocument()
  })

  it('shows the default mascot avatar when the candidate has no photo', () => {
    const { container } = render(<CandidateCell name="Nguyễn Văn An" meta="an@example.com" />)
    expect(container.querySelector('.ds-avatar')).toHaveClass('ds-avatar--mascot')
    expect(screen.getByText('an@example.com')).toBeInTheDocument()
  })
})
