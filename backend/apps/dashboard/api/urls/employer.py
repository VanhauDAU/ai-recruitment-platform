from django.urls import path

from ..views import EmployerDashboardView, EmployerTableExportView

urlpatterns = [
    path('', EmployerDashboardView.as_view(), name='employer-dashboard'),
    path('exports/table/', EmployerTableExportView.as_view(), name='employer-table-export'),
]
