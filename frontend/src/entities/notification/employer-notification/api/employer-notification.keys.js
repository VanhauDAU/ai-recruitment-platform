export const employerNotificationKeys = {
  all: ['employer-notifications'],
  lists: () => [...employerNotificationKeys.all, 'list'],
  list: (params = {}) => [...employerNotificationKeys.lists(), params],
  // Pages of the notification center (filters + page); kept apart from the bell's preview.
  feed: (params = {}) => [...employerNotificationKeys.lists(), 'feed', params],
  unread: () => [...employerNotificationKeys.all, 'unread'],
  preferences: () => [...employerNotificationKeys.all, 'preferences'],
  activities: () => [...employerNotificationKeys.all, 'activities'],
  activityList: (params = {}) => [...employerNotificationKeys.activities(), params],
}
