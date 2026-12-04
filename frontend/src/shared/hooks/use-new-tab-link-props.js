import { useMediaQuery } from './use-media-query'

const NEW_TAB = Object.freeze({ target: '_blank', rel: 'noopener' })
const SAME_TAB = Object.freeze({})

export function useNewTabLinkProps() {
  return useMediaQuery('(hover: hover) and (pointer: fine)') ? NEW_TAB : SAME_TAB
}
