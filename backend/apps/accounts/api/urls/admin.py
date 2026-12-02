from django.urls import include, path
from rest_framework.routers import SimpleRouter

from ..views.admin_accounts import AdminAccountViewSet
from ..views.admin_audit import AdminAuditLogViewSet
from ..views.admin_invitations import AdminInvitationViewSet
from ..views.admin_mfa import AdminAccountMfaResetView

router = SimpleRouter()
router.register('audit-logs', AdminAuditLogViewSet, basename='admin-audit-log')
router.register('accounts', AdminAccountViewSet, basename='admin-account')
router.register(
    'account-invitations',
    AdminInvitationViewSet,
    basename='admin-account-invitation',
)

urlpatterns = [
    # Trước router: `accounts/<id>/…` của viewset không có action này.
    path(
        'accounts/<str:public_id>/mfa-reset/',
        AdminAccountMfaResetView.as_view(),
        name='admin-account-mfa-reset',
    ),
    path('', include(router.urls)),
]
