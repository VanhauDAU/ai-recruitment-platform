const lists = ['cv-templates']

export const cvTemplateKeys = {
  categories: () => ['cv-categories'],
  lists,
  list: (locale, filter) => [...lists, locale, filter],
  showcase: (placement) => [...lists, placement],
  forLocale: (locale) => [...lists, 'all', locale],
  detail: (slug, locale) => ['cv-template', slug, locale],
  related: (slug, locale) => ['cv-template-related', slug, locale],
  positionOptions: (locale) => ['cv-position-options', locale],
  preview: (...parts) => ['cv-template-preview', ...parts],
  backgrounds: () => ['cv-backgrounds'],
  sampleContents: (locale) => ['cv-sample-contents', locale],
}
