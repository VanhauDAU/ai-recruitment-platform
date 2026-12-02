import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ExtractedProfile from './ExtractedProfile'

const item = { title: '', subtitle: '', start: null, end: null, lines: [] }
const profile = {
  title: 'Backend Developer',
  skill_groups: [],
  experience: { months: 30, estimated: false },
  education_level: 'university',
  position_level: '',
  languages: [],
  contacts: [
    { kind: 'email', value: 'an@example.com', url: 'mailto:an@example.com' },
    { kind: 'github', value: 'github.com/an', url: 'https://github.com/an' },
  ],
  sections: [
    {
      key: 'experience',
      items: [
        { ...item, title: 'Backend Developer', subtitle: 'Công ty A', start: '2024-06', end: null, lines: ['• Viết API, mã nguồn github.com/an/api.'] },
        { ...item, title: 'Thực tập sinh', subtitle: 'Công ty B', start: '2023-01', end: '2023-06' },
      ],
    },
    { key: 'summary', items: [{ ...item, lines: ['Ba năm làm backend.'] }] },
  ],
}

describe('ExtractedProfile', () => {
  it('hiện liên hệ thành link, kinh nghiệm thành dòng thời gian và gắn link trong nội dung', () => {
    render(<ExtractedProfile profile={profile} />)

    expect(screen.getByRole('link', { name: 'an@example.com' })).toHaveAttribute('href', 'mailto:an@example.com')
    const github = screen.getByRole('link', { name: 'github.com/an' })
    expect(github).toHaveAttribute('href', 'https://github.com/an')
    expect(github).toHaveAttribute('rel', 'noopener noreferrer nofollow')

    const jobs = screen.getAllByRole('listitem').filter((node) => node.classList.contains('fit-timeline__item'))
    expect(jobs).toHaveLength(2)
    expect(jobs[0]).toHaveClass('fit-timeline__item--current')
    expect(within(jobs[0]).getByText('Hiện tại')).toBeInTheDocument()
    expect(within(jobs[1]).getByText('01/2023 – 06/2023')).toBeInTheDocument()
    expect(within(jobs[1]).getByText('6 tháng')).toBeInTheDocument()
    // Dấu đầu dòng của CV được thay bằng dấu của giao diện; đường dẫn trong câu thành link.
    expect(within(jobs[0]).getByRole('link', { name: 'github.com/an/api' })).toHaveAttribute('href', 'https://github.com/an/api')
    expect(jobs[0]).not.toHaveTextContent('•')
    expect(screen.getByText('Ba năm làm backend.')).toBeInTheDocument()
  })

  it('không có khối liên hệ khi backend không trả (Tìm CV ẩn danh)', () => {
    render(<ExtractedProfile profile={{ ...profile, contacts: [] }} />)
    expect(screen.queryByRole('list', { name: 'Liên hệ' })).not.toBeInTheDocument()
  })
})
