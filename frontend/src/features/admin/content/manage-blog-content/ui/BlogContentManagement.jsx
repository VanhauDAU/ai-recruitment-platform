import { useSearchParams } from 'react-router'
import { m } from '@/shared/config/i18n'
import { Tabs } from '@/shared/ui/core'
import CategoryManager from './CategoryManager'
import PinManager from './PinManager'
import PostList from './PostList'

const TABS = ['posts', 'categories', 'tags', 'pins']

/** Bốn tab của Cẩm nang nghề nghiệp; tab nằm trên URL (`?tab=`), tab Bài viết là mặc định. */
export default function BlogContentManagement({ tagPanel }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'posts'
  const changeTab = (key) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    if (key === 'posts') next.delete('tab')
    else next.set('tab', key)
    return next
  }, { replace: true })

  return (
    <Tabs
      value={tab}
      onChange={changeTab}
      ariaLabel={m.admin_nav_blog()}
      panelClassName="pt-4"
      items={[
        { value: 'posts', label: 'Bài viết', content: <PostList /> },
        { value: 'categories', label: 'Danh mục', content: <CategoryManager /> },
        { value: 'tags', label: 'Thẻ', content: tagPanel },
        { value: 'pins', label: 'Bài ghim', content: <PinManager /> },
      ]}
    />
  )
}
