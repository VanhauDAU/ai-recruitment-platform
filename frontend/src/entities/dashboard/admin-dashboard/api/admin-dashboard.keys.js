export const adminDashboardKeys = {
  all: ['admin-dashboard'],
  detail: (period) => [...adminDashboardKeys.all, period],
  queues: ['admin-dashboard', 'queues'],
}
