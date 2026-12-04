from django.urls import path

from apps.accounts.api.permissions import IsEmployer

from ...domain import Role
from ..views.extras import (
    InterviewCancelView,
    InterviewCreateView,
    MessageCvExportDetailView,
    MessageCvExportDownloadView,
    MessageCvExportView,
    ShareableJobsView,
)
from ..views.interview_reviews import (
    InterviewEndView,
    InterviewMyReviewView,
    InterviewProxyReviewView,
    InterviewReviewRemindView,
    InterviewReviewsView,
)
from ..views.interviews import (
    InterviewBatchView,
    InterviewCalendarView,
    InterviewConflictsView,
    InterviewDetailView,
    InterviewersView,
    InterviewExportView,
    InterviewIcsView,
    InterviewSummaryView,
)
from ._shared import conversation_routes


def _view(view_class):
    return view_class.as_view(role=Role.RECRUITER, permission_classes=[IsEmployer])


# Route cố định đứng trước route bắt-tất-cả `conversations/<public_id>/`.
urlpatterns = [
    path(
        'conversations/shareable-jobs/',
        _view(ShareableJobsView),
        name='employer-conversation-shareable-jobs',
    ),
    *conversation_routes('employer', Role.RECRUITER, IsEmployer),
    path(
        'conversations/<str:public_id>/interviews/',
        _view(InterviewCreateView),
        name='employer-conversation-interviews',
    ),
    path(
        'conversations/<str:public_id>/messages/<str:message_id>/cv-export/',
        _view(MessageCvExportView),
        name='employer-conversation-cv-export',
    ),
    path(
        'conversations/<str:public_id>/messages/<str:message_id>/cv-export/<str:export_id>/',
        _view(MessageCvExportDetailView),
        name='employer-conversation-cv-export-detail',
    ),
    path(
        'conversations/<str:public_id>/messages/<str:message_id>/cv-export/<str:export_id>/download/',
        _view(MessageCvExportDownloadView),
        name='employer-conversation-cv-export-download',
    ),
    path('interviews/', _view(InterviewCalendarView), name='employer-interviews'),
    path('interviews/batch/', _view(InterviewBatchView), name='employer-interview-batch'),
    path('interviews/summary/', _view(InterviewSummaryView), name='employer-interview-summary'),
    path('interviews/export/', InterviewExportView.as_view(), name='employer-interview-export'),
    path(
        'interviews/conflicts/',
        _view(InterviewConflictsView),
        name='employer-interview-conflicts',
    ),
    path('interviewers/', _view(InterviewersView), name='employer-interviewers'),
    path('interviews/<str:public_id>/', _view(InterviewDetailView), name='employer-interview'),
    path(
        'interviews/<str:public_id>/calendar.ics',
        _view(InterviewIcsView),
        name='employer-interview-ics',
    ),
    path(
        'interviews/<str:public_id>/cancel/',
        _view(InterviewCancelView),
        name='employer-interview-cancel',
    ),
    path('interviews/<str:public_id>/end/', _view(InterviewEndView), name='employer-interview-end'),
    path(
        'interviews/<str:public_id>/reviews/',
        _view(InterviewReviewsView),
        name='employer-interview-reviews',
    ),
    path(
        'interviews/<str:public_id>/reviews/mine/',
        _view(InterviewMyReviewView),
        name='employer-interview-review-mine',
    ),
    path(
        'interviews/<str:public_id>/reviews/remind/',
        _view(InterviewReviewRemindView),
        name='employer-interview-review-remind',
    ),
    path(
        'interviews/<str:public_id>/reviews/<int:review_id>/',
        _view(InterviewProxyReviewView),
        name='employer-interview-review',
    ),
]
