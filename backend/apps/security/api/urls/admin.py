from django.urls import path
from rest_framework.routers import SimpleRouter

from apps.security.api.views.access import AdminPermissionMatrixView
from apps.security.api.views.alerts import AdminIPRuleViewSet, AdminSecurityAlertViewSet
from apps.security.api.views.events import AdminSecurityEventViewSet
from apps.security.api.views.overview import AdminPiiAccessViewSet, AdminSecurityOverviewView
from apps.security.api.views.sessions import AdminSessionViewSet

router = SimpleRouter()
router.register('events', AdminSecurityEventViewSet, basename='admin-security-event')
router.register('alerts', AdminSecurityAlertViewSet, basename='admin-security-alert')
router.register('ip-rules', AdminIPRuleViewSet, basename='admin-security-ip-rule')
router.register('sessions', AdminSessionViewSet, basename='admin-security-session')
router.register('pii-access', AdminPiiAccessViewSet, basename='admin-security-pii-access')

urlpatterns = [
    path('overview/', AdminSecurityOverviewView.as_view(), name='admin-security-overview'),
    path(
        'permission-matrix/',
        AdminPermissionMatrixView.as_view(),
        name='admin-security-permission-matrix',
    ),
    *router.urls,
]
