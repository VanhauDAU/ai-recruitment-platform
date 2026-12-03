export const bannerKeys = {
  all: ['banners'],
  public: (placement) => ['banners', 'public', placement || 'all'],
  adminRoot: ['banners', 'admin'],
  admin: (placement) => ['banners', 'admin', placement],
}
