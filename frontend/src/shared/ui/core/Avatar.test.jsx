import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Avatar from './Avatar'
import { mascotAvatar } from './mascot-avatar'

const root = (container) => container.querySelector('.ds-avatar')

describe('Avatar mascot mặc định', () => {
  it('cùng một người luôn ra cùng một biến thể, không phân biệt hoa thường', () => {
    expect(mascotAvatar('Nguyễn Văn An')).toEqual(mascotAvatar('  nguyễn văn an '))
    expect(mascotAvatar('Nguyễn Văn An').poster).toMatch(/^\/images\/mascot\/avatars\/[a-z-]+-[12]\.webp\?v=\d+$/)
    expect(mascotAvatar('')).toBeNull()
  })

  it('chia đều người dùng vào đủ 16 biến thể', () => {
    const variants = new Set(Array.from({ length: 400 }, (_, i) => mascotAvatar(`user-${i}`).poster))
    expect(variants.size).toBe(16)
  })

  it('người chưa có ảnh dùng mascot, chỉ phát video khi rê chuột', () => {
    const { container } = render(<Avatar name="Trần Thị Bích" />)
    expect(root(container)).toHaveClass('ds-avatar--mascot', 'ds-avatar--mascot-head')
    expect(container.querySelector('video')).toBeNull()

    fireEvent.pointerEnter(root(container))
    const video = container.querySelector('video')
    expect(video).toHaveAttribute('src', mascotAvatar('Trần Thị Bích').video)
    expect(video).toHaveAttribute('poster', mascotAvatar('Trần Thị Bích').poster)

    fireEvent.pointerLeave(root(container))
    expect(container.querySelector('video')).toBeNull()
  })

  it('motion="loop" phát ngay, motion="none" không phát', () => {
    const { container, rerender } = render(<Avatar name="Lê Hoàng" size={64} motion="loop" />)
    expect(container.querySelector('video')).not.toBeNull()
    expect(root(container)).not.toHaveClass('ds-avatar--mascot-head')

    rerender(<Avatar name="Lê Hoàng" size={64} motion="none" />)
    fireEvent.pointerEnter(root(container))
    expect(container.querySelector('video')).toBeNull()
  })

  it('giữ ảnh thật, logo và lựa chọn chữ cái đầu', () => {
    const cases = [
      <Avatar key="src" name="An" src="/a.png" />,
      <Avatar key="logo" name="Công ty ProCV" variant="logo" />,
      <Avatar key="initials" name="Fanpage" fallback="initials" />,
      <Avatar key="anon" icon={<svg />} />,
    ]
    for (const avatar of cases) {
      const { container, unmount } = render(avatar)
      expect(root(container)).not.toHaveClass('ds-avatar--mascot')
      unmount()
    }
  })
})
