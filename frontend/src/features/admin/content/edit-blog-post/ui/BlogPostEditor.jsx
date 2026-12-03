import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import {
  adminBlogKeys,
  blogStateTone,
  getAdminBlogCategories,
  getAdminBlogMedia,
  getAdminBlogPost,
  getAdminBlogTags,
  importAdminBlogThumbnail,
  uploadAdminBlogContentImage,
  uploadAdminBlogThumbnail,
} from '@/entities/content/blog'
import { getJobCategories } from '@/entities/job/job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { useSmartBack } from '@/shared/hooks/use-smart-back'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Badge, Button, QueryState, SkeletonText } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import { getEditorCompletion } from '../model/editor-completion'
import { EMPTY_FORM_VALUES } from '../model/editor-options'
import { useBlogAutosave } from '../model/use-blog-autosave'
import { useBlogPostWorkflow } from '../model/use-blog-post-workflow'
import BlogActionDialog from './BlogActionDialog'
import BlogEditorActions from './BlogEditorActions'
import BlogEditorBody from './BlogEditorBody'
import BlogEditorSidebar from './BlogEditorSidebar'
import BlogPreviewSheet from './BlogPreviewSheet'

/** Trang biên tập bài viết (tạo mới khi không có `publicId`): tự lưu, xem trước, xuất bản và các thao tác biên tập. */
export default function BlogPostEditor({ publicId }) {
  const goBack = useSmartBack(adminPath('/blog'))
  const [previewOpen, setPreviewOpen] = useState(false)
  const form = useAppForm({ defaultValues: EMPTY_FORM_VALUES })
  const values = useWatch({ control: form.control })

  const postQuery = useQuery({
    queryKey: adminBlogKeys.post(publicId),
    queryFn: ({ signal }) => getAdminBlogPost(publicId, { signal }),
    enabled: Boolean(publicId),
  })
  const categoriesQuery = useQuery({ queryKey: adminBlogKeys.categories, queryFn: getAdminBlogCategories })
  const tagsQuery = useQuery({ queryKey: adminBlogKeys.tags(), queryFn: ({ signal }) => getAdminBlogTags({}, { signal }) })
  const jobsQuery = useQuery({ queryKey: ['job-categories', 'blog-editor'], queryFn: () => getJobCategories() })

  const post = postQuery.data
  const isNew = !publicId
  const canEdit = isNew || Boolean(post?.allowed_actions?.includes('edit'))
  const allowedActions = post?.allowed_actions || []
  const slug = post?.editable_version?.slug
  const autosave = useBlogAutosave({ form, publicId, post, canEdit })
  const workflow = useBlogPostWorkflow({ form, publicId, post, autosave })

  const applyThumbnail = (saved) => {
    form.setValue('thumbnail_storage_key', saved.path)
    form.setValue('thumbnail_url', saved.url)
    autosave.markDirty()
    message.success('Đã tải ảnh đại diện.')
  }
  const uploadThumbnail = useMutation({
    mutationFn: uploadAdminBlogThumbnail,
    onSuccess: applyThumbnail,
    onError: (error) => message.error(getApiErrorMessage(error, 'Không thể tải ảnh đại diện.')),
  })
  const importThumbnail = useMutation({
    mutationFn: importAdminBlogThumbnail,
    onSuccess: applyThumbnail,
    onError: (error) => message.error([error.response?.data?.url].flat()[0] || m.admin_blog_thumbnail_link_error()),
  })

  const title = values.title?.trim() || 'Bài viết chưa đặt tên'
  const header = (
    <PageHeader
      title={title}
      onBack={goBack}
      badge={post && (
        <>
          <Badge tone={blogStateTone(post.editorial_state)}>{post.editorial_state_label}</Badge>
          {!canEdit && <Badge>Chỉ xem nội dung</Badge>}
        </>
      )}
    />
  )

  if (publicId && !post) {
    return (
      <Page>
        {header}
        <QueryState query={postQuery} errorTitle="Không thể tải bài viết" skeleton={<SkeletonText lines={8} />} />
      </Page>
    )
  }

  return (
    <Page>
      {header}
      {autosave.conflict && (
        <Alert
          tone="warning"
          title={m.admin_blog_conflict()}
          action={<Button size="sm" onClick={() => window.location.reload()}>Tải bản mới</Button>}
        />
      )}
      <FormProvider {...form}>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <BlogEditorBody
            categories={categoriesQuery.data || []}
            disabled={!canEdit}
            onLoadImages={getAdminBlogMedia}
            onUploadImage={uploadAdminBlogContentImage}
            slug={slug}
          />
          <BlogEditorSidebar
            allowedActions={allowedActions}
            completion={getEditorCompletion(values)}
            disabled={!canEdit}
            jobs={jobsQuery.data || []}
            jobsLoading={jobsQuery.isPending}
            onAction={workflow.startAction}
            onUploadThumbnail={(file) => canEdit && uploadThumbnail.mutate(file)}
            onImportThumbnail={importThumbnail.mutateAsync}
            thumbnailImporting={importThumbnail.isPending}
            post={post}
            slug={slug}
            tags={tagsQuery.data || []}
            tagsError={tagsQuery.isError}
            tagsLoading={tagsQuery.isPending}
            values={values}
          />
        </div>
      </FormProvider>
      <BlogEditorActions
        allowedActions={allowedActions}
        canEdit={canEdit}
        creating={workflow.creating}
        isNew={isNew}
        onCreate={workflow.createDraft}
        onPreview={() => setPreviewOpen(true)}
        onPublish={() => workflow.startAction('publish')}
        onSave={() => autosave.saveNow({ notify: true })}
        saveState={autosave.saveState}
        saving={autosave.saving}
      />
      <BlogPreviewSheet
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        values={values}
        categoryName={categoriesQuery.data?.find((item) => item.public_id === values.category_public_id)?.name}
      />
      <BlogActionDialog dialog={workflow.dialog} />
    </Page>
  )
}
