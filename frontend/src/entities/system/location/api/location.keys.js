export const locationKeys = {
  all: ['locations'],
  provinces: () => [...locationKeys.all, 'provinces'],
  wards: (provinceId) => [...locationKeys.all, 'wards', provinceId],
  byIds: (ids = []) => [...locationKeys.all, 'by-ids', ids.join(',')],
  geoWard: (slug) => [...locationKeys.all, 'geo-ward', slug],
}
