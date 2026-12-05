export const followCompanyKeys = {
  status: (publicId) => ['company-follow', 'status', publicId],
  followedLists: ['company-follow', 'followed'],
  followedList: (page) => ['company-follow', 'followed', { page }],
}
