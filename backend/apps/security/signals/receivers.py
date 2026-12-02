from django.dispatch import receiver

from common.security.signals import security_event

from ..services import evaluate_event, record_event


@receiver(security_event, dispatch_uid='security.record_event')
def store_security_event(sender, *, kind, request, user, identifier, portal, metadata, **kwargs):
    event = record_event(
        kind,
        request=request,
        user=user,
        identifier=identifier,
        portal=portal,
        metadata=metadata,
    )
    if event is not None:
        evaluate_event(event)
