import { ChevronsUpDownIcon, ListIcon, LoaderCircleIcon, XIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Badge, Button, Dialog, SearchInput } from '@/shared/ui/core'
import { useFieldControlProps } from '@/shared/ui/core/field-context'
import {
  buildCategoryTree,
  categoryPath,
  isSpecializationLeaf,
  reduceToCategoryIds,
  selectedLeafSet,
  toggleNodeLeaves,
} from '../lib/job-category-tree'
import CategoryBrowser from './CategoryBrowser'
import '@/shared/ui/core/control.css'

const ALL_GROUP_ID = '__all__'
const validIds = (value) => [...new Set((Array.isArray(value) ? value : [])
  .map(Number)
  .filter((item) => Number.isInteger(item) && item > 0))]

/**
 * Chọn ngành nghề trên cây danh mục (danh mục nghề → nghề → vị trí chuyên môn).
 * - Chọn nhiều (mặc định, bộ lọc tìm việc): tích cả nhánh, bấm "Chọn ngành nghề" để áp dụng;
 *   `value` là danh sách ID rút gọn.
 * - `multiple={false}` (gán chuyên môn cho tin): chỉ lá loại chuyên môn chọn được, bấm là chọn;
 *   `value` là một ID.
 * Ô tìm lọc không dấu trên toàn cây.
 */
export default function JobCategoryTreePicker({
  categories = [],
  value,
  onChange = () => {},
  onBlur,
  multiple = true,
  ariaLabel = multiple ? m.job_category_picker_label() : undefined,
  placeholder = multiple ? m.job_category_picker_all() : m.ui_select_placeholder(),
  size = multiple ? 'lg' : 'md',
  showSelectionChips = false,
  loading = false,
  className,
  invalid,
  disabled,
  id,
  ref,
}) {
  const field = useFieldControlProps({ id, invalid, disabled })
  const tree = useMemo(() => buildCategoryTree(categories), [categories])
  const selectedIds = useMemo(() => (multiple ? validIds(value) : []), [multiple, value])
  const appliedLeaves = useMemo(() => selectedLeafSet(selectedIds, tree.leavesUnder), [selectedIds, tree])
  const [open, setOpen] = useState(false)
  const [draftLeaves, setDraftLeaves] = useState(() => new Set())
  const [query, setQuery] = useState('')
  const selectedNode = multiple ? null : tree.byId.get(Number(value))

  // Cây chưa nối được tới lá chuyên môn nào thì gom mọi chuyên môn vào một nhóm phẳng.
  const groups = useMemo(() => {
    if (multiple || tree.groups.some((group) => tree.leavesUnder(group.id).some((leaf) => isSpecializationLeaf(tree, tree.byId.get(leaf))))) {
      return tree.groups
    }
    return [{ id: ALL_GROUP_ID, name: m.job_category_picker_all() }]
  }, [multiple, tree])
  const picker = {
    tree,
    groups,
    multiple,
    value: selectedNode?.id,
    selectedLeaves: draftLeaves,
    initialGroupId: selectedNode ? categoryPath(tree, selectedNode.id)[0]?.id : undefined,
    childrenOf: (node) => (node.id === ALL_GROUP_ID
      ? categories.filter((item) => isSpecializationLeaf(tree, item))
      : tree.childrenOf[node.id] || []),
    onToggle: (nodeId) => setDraftLeaves((current) => toggleNodeLeaves(nodeId, current, tree.leavesUnder)),
    onPick: (nodeId) => {
      onChange(nodeId)
      setOpen(false)
    },
  }

  function openDialog() {
    setDraftLeaves(new Set(appliedLeaves))
    setQuery('')
    setOpen(true)
  }

  function close() {
    setOpen(false)
    onBlur?.()
  }

  const hasValue = multiple ? appliedLeaves.size > 0 : Boolean(selectedNode)
  const label = multiple
    ? hasValue ? m.job_category_picker_selected_count({ count: selectedIds.length }) : placeholder
    : selectedNode?.name || placeholder

  return (
    <div className={cx('ds-native', className)}>
      <div className="relative w-full">
        <button
          ref={ref}
          id={field.id}
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={field['aria-invalid']}
          aria-describedby={field['aria-describedby']}
          data-invalid={field.invalid || undefined}
          disabled={field.disabled || loading}
          onClick={openDialog}
          className={cx('ds-control ds-control--trigger w-full', size !== 'md' && `ds-control--${size}`, multiple && hasValue && 'pr-9')}
        >
          {multiple && (loading ? <LoaderCircleIcon aria-hidden className="ds-spin text-brand-strong" /> : <ListIcon aria-hidden className="text-brand-strong" />)}
          <span className="ds-control__value" data-placeholder={hasValue ? undefined : ''}>{label}</span>
          {!(multiple && hasValue) && <ChevronsUpDownIcon aria-hidden className="ds-control__chevron" />}
        </button>
        {multiple && hasValue && !field.disabled && (
          <button
            type="button"
            aria-label={m.job_category_picker_clear_all()}
            onClick={() => onChange([])}
            className="ds-control__clear absolute right-2 top-1/2 -translate-y-1/2"
          >
            <XIcon aria-hidden />
          </button>
        )}
      </div>

      {showSelectionChips && selectedIds.length > 0 && (
        <div aria-label={m.job_category_picker_selected()} className="mt-2 flex flex-wrap gap-2">
          {selectedIds.map((categoryId) => {
            const name = tree.byId.get(categoryId)?.name || m.job_category_picker_fallback({ id: categoryId })
            return (
              <Badge key={categoryId} tone="brand" onRemove={() => onChange(selectedIds.filter((item) => item !== categoryId))}>
                {name}
              </Badge>
            )
          })}
        </div>
      )}

      <Dialog
        open={open}
        onClose={close}
        size="xl"
        className="ds-native"
        title={multiple ? m.job_category_picker_title() : m.job_category_picker_title_single()}
        footerStart={multiple && (
          <Button variant="link" disabled={!draftLeaves.size} onClick={() => setDraftLeaves(new Set())}>
            {m.job_category_picker_clear()}{draftLeaves.size > 0 && ` (${draftLeaves.size})`}
          </Button>
        )}
        footer={multiple && (
          <>
            <Button onClick={close}>{m.common_action_cancel()}</Button>
            <Button
              variant="primary"
              onClick={() => {
                onChange(reduceToCategoryIds(draftLeaves, tree.groups, tree.childrenOf, tree.leavesUnder))
                close()
              }}
            >
              {m.job_category_picker_apply()}
            </Button>
          </>
        )}
      >
        <div className="space-y-3">
          <SearchInput
            aria-label={m.job_category_picker_search()}
            placeholder={m.job_category_picker_search_placeholder()}
            value={query}
            onChange={setQuery}
          />
          <CategoryBrowser picker={picker} query={query} />
        </div>
      </Dialog>
    </div>
  )
}
