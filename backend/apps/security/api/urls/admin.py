from rest_framework.routers import SimpleRouter

from apps.security.api.views.alerts import AdminIPRuleViewSet, AdminSecurityAlertViewSet
from apps.security.api.views.events import AdminSecurityEventViewSet

router = SimpleRouter()
router.register('events', AdminSecurityEventViewSet, basename='admin-security-event')
router.register('alerts', AdminSecurityAlertViewSet, basename='admin-security-alert')
router.register('ip-rules', AdminIPRuleViewSet, basename='admin-security-ip-rule')

urlpatterns = router.urls
