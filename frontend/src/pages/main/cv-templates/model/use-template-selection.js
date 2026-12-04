import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { searchParamsFromSelection, selectionFromSearchParams } from './template-selection-params'

export function useTemplateSelection(pathLocale, defaultColorSlug) {
  const [params, setParams] = useSearchParams()
  const selection = useMemo(() => selectionFromSearchParams(params, pathLocale), [params, pathLocale])
  const update = useCallback((patch) => {
    setParams((current) => {
      const next = searchParamsFromSelection(
        { ...selectionFromSearchParams(current, pathLocale), ...patch },
        { pathLocale, defaultColorSlug },
      )
      return next.toString() === current.toString() ? current : next
    }, { replace: true })
  }, [setParams, pathLocale, defaultColorSlug])
  return { selection, update, hasQuery: params.toString() !== '' }
}
