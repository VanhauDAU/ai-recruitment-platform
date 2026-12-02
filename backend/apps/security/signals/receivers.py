from django.dispatch import receiver

from common.security.signals import security_event

from ..services import record_event


@receiver(security_event, dispatch_uid='security.record_event')
def store_security_event(sender, *, kind, request, user, identifier, portal, metadata, **kwargs):
    record_event(
        kind,
        request=request,
        user=user,
        identifier=identifier,
        portal=portal,
        metadata=metadata,
    )
