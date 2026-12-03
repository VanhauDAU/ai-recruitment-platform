const root = ['site-settings']

export const siteSettingsKeys = {
  all: root,
  public: () => [...root, 'public'],
  linkGroups: (placement) => [...root, 'link-groups', placement || 'all'],
}
