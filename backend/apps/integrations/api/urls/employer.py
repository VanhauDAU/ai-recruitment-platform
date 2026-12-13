from django.urls import path

from ..views.google import (
    GoogleCallbackView,
    GoogleConnectionView,
    GoogleConnectStartView,
    GoogleMeetLinkView,
)

urlpatterns = [
    path('google/', GoogleConnectionView.as_view(), name='employer-google-connection'),
    path('google/authorize/', GoogleConnectStartView.as_view(), name='employer-google-authorize'),
    path('google/callback/', GoogleCallbackView.as_view(), name='employer-google-callback'),
    path('google/meet-links/', GoogleMeetLinkView.as_view(), name='employer-google-meet-links'),
]
