import { useQuery } from '@tanstack/react-query'
import { Building2Icon, LayoutPanelTopIcon, PencilLineIcon, UsersIcon } from 'lucide-react'
import { Suspense, useState } from 'react'
import { employerCompanyPageKeys, getEmployerCompanyPage } from '@/entities/company/employer-company-page'
import { CompanyLayoutControls, useCompanyLayoutDraft } from '@/features/employer/company/customize-company-page'
import { CompanyCompletenessMeter, CompanyContentEditor } from '@/features/employer/company/edit-company-page-content'
import { CompanyPageEditors } from '@/features/employer/company/manage-company-page-editors'
import { employerAppPath } from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { EmptyState, LinkButton, LoadingState, QueryState, Sheet, SkeletonText, Tabs } from '@/shared/ui/core'
import { Page, PageHeader, Panel } from '@/shared/ui/layout'
import CompanyPageHeader from './CompanyPageHeader'
import CompanyPagePreview from './CompanyPagePreview'
import '@/shared/ui/layout/tab-frame.css'

// Thêm tab mới bằng một phần tử: `visible(page)` đọc payload, `render` nhận ngữ cảnh workspace.
const WORKSPACE_TABS = [
  {
    value: 'layout',
    icon: <LayoutPanelTopIcon aria-hidden />,
    label: m.employer_company_tab_layout(),
    visible: () => true,
    render: ({ page, controller }) => <CompanyLayoutControls page={page} controller={controller} />,
  },
  {
    value: 'content',
    icon: <PencilLineIcon aria-hidden />,
    label: m.employer_company_tab_content(),
    visible: (page) => Boolean(page.content_form),
    render: ({ page, focusCard }) => (
      <Suspense fallback={<LoadingState delay={300} fallback={<SkeletonText lines={8} />} />}>
        <CompanyContentEditor page={page} focusCard={focusCard} />
      </Suspense>
    ),
  },
  {
    value: 'editors',
    icon: <UsersIcon aria-hidden />,
    label: m.employer_company_tab_editors(),
    visible: (page) => Boolean(page.permissions.can_manage_editors),
    render: () => <CompanyPageEditors />,
  },
]

function CompanyPageWorkspace({ page }) {
  const controller = useCompanyLayoutDraft(page)
  // Từ 1280px bản xem trước đứng cạnh điều khiển; hẹp hơn thì mở trong Sheet.
  const wide = useMediaQuery('(min-width: 1280px)')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('layout')
  const [focusCard, setFocusCard] = useState(null)
  const [showPending, setShowPending] = useState(false)
  const previewProps = {
    content: page.content,
    layout: controller.draft,
    registry: page.registry,
    pinnedJobs: controller.pinnedJobs,
    contentForm: page.content_form,
    showPending,
    onShowPendingChange: setShowPending,
  }
  // Mục còn thiếu của thước đo mở tab "Nội dung" rồi cuộn tới thẻ tương ứng.
  const openContentCard = (id) => {
    setActiveTab('content')
    setFocusCard({ id })
  }

  return (
    <>
      <CompanyPageHeader
        page={page}
        onPreview={wide ? undefined : () => setPreviewOpen(true)}
        completeness={page.completeness && (
          <CompanyCompletenessMeter completeness={page.completeness} onOpenItem={openContentCard} />
        )}
      />
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(24rem,2fr)_minmax(0,3fr)]">
        <Tabs
          ariaLabel={m.employer_company_workspace_label()}
          value={activeTab}
          onChange={setActiveTab}
          className="ds-tab-frame min-w-0"
          items={WORKSPACE_TABS.filter((tab) => tab.visible(page)).map((tab) => ({
            value: tab.value,
            icon: tab.icon,
            label: tab.label,
            content: tab.render({ page, controller, focusCard }),
          }))}
        />
        {wide && (
          <aside className="sticky top-4 min-w-0" aria-label={m.employer_company_preview_page()}>
            <Panel title={m.employer_company_preview_title()}>
              <CompanyPagePreview {...previewProps} wide />
            </Panel>
          </aside>
        )}
      </div>
      {!wide && (
        <Sheet open={previewOpen} onClose={() => setPreviewOpen(false)} size="content" title={m.employer_company_preview_page()}>
          <CompanyPagePreview {...previewProps} />
        </Sheet>
      )}
    </>
  )
}

/** Workspace "Trang công ty" của nhà tuyển dụng: bố cục tức thì, nội dung, người biên tập và bản xem trước. */
export default function EmployerCompanyPage() {
  const query = useQuery({
    queryKey: employerCompanyPageKeys.page,
    queryFn: ({ signal }) => getEmployerCompanyPage({ signal }),
    // Lỗi 4xx (404: chưa liên kết công ty) không đổi khi thử lại; lỗi khác thử thêm một lần.
    retry: (failureCount, error) => !(error?.response?.status < 500) && failureCount < 1,
  })
  return (
    <Page width="wide">
      {query.data === undefined && <PageHeader title={m.employer_company_header_title()} />}
      {query.error?.response?.status === 404 ? (
        <EmptyState
          icon={<Building2Icon />}
          title={m.employer_company_page_not_linked()}
          action={<LinkButton variant="primary" to={employerAppPath('/cai-dat/cong-ty')}>{m.employer_company_update_info()}</LinkButton>}
        />
      ) : (
        <QueryState
          query={query}
          errorTitle={m.employer_company_page_load_error()}
          skeleton={<div aria-busy="true" aria-label={m.employer_company_page_loading()}><SkeletonText lines={10} /></div>}
        >
          {(page) => <CompanyPageWorkspace page={page} />}
        </QueryState>
      )}
    </Page>
  )
}
