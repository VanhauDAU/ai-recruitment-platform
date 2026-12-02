from rest_framework.routers import SimpleRouter

from apps.security.api.views.events import AdminSecurityEventViewSet

router = SimpleRouter()
router.register('events', AdminSecurityEventViewSet, basename='admin-security-event')

urlpatterns = router.urls
