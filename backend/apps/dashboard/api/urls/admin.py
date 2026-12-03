from django.urls import path

from ..views import AdminDashboardView, AdminQueueSummaryView, AdminTableExportView

urlpatterns = [
    path('', AdminDashboardView.as_view(), name='admin-dashboard'),
    path('queues/', AdminQueueSummaryView.as_view(), name='admin-dashboard-queues'),
    path('exports/table/', AdminTableExportView.as_view(), name='admin-table-export'),
]
