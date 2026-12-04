import { foldText } from '@/shared/lib/text'

export function searchDestinations(destinations, query) {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  if (!words.length) return destinations
  const phrase = words.join(' ')
  return destinations
    .map((destination, order) => {
      const label = foldText(destination.label)
      const haystack = foldText(destination.breadcrumb.join(' '))
      if (!words.every((word) => haystack.includes(word))) return null
      const rank = label.startsWith(phrase) ? 0 : label.includes(phrase) ? 1 : 2
      return { destination, rank, order }
    })
    .filter(Boolean)
    .sort((left, right) => left.rank - right.rank || left.order - right.order)
    .map(({ destination }) => destination)
}
