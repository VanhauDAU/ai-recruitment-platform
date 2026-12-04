"""Kết thúc sớm và đánh giá theo vòng phỏng vấn (ADR-0042)."""

from django.http import Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response

from apps.applications.api.serializers import (
    ApplicationReviewSerializer,
    ProxyReviewSerializer,
    ReviewLinkSerializer,
    ReviewSubmitSerializer,
    review_summary,
)

from ...domain import InterviewAccess
from ...selectors import (
    CalendarScope,
    interview_review_board,
    recruiter_interviews_queryset,
    with_review_state,
)
from ...services import (
    delete_proxy_review,
    end_interview,
    present_calendar_interview,
    remind_reviewer,
    round_actions,
    save_my_review,
    save_proxy_review,
)
from ..serializers import (
    InterviewReviewRemindSerializer,
)
from .extras import InterviewWriteView


def _round(request, public_id):
    """Buổi người gọi tổ chức, dự phỏng vấn, hoặc (owner) của công ty."""
    queryset = recruiter_interviews_queryset(request.user)
    interview = queryset.filter(public_id=public_id).first()
    if interview is None:
        company = recruiter_interviews_queryset(request.user, scope=CalendarScope.COMPANY)
        interview = company.filter(public_id=public_id).first()
    if interview is None:
        raise Http404
    return interview


def _presented(request, public_id):
    interview = with_review_state(recruiter_interviews_queryset(request.user), request.user).get(
        public_id=public_id
    )
    return present_calendar_interview(interview, request.user)


def board_payload(interview, viewer):
    access = interview.access_for(viewer)
    board = interview_review_board(interview, viewer, access)
    return {
        'summary': review_summary(board['reviews']),
        'results': ApplicationReviewSerializer(board['reviews'], many=True).data,
        'mine': ApplicationReviewSerializer(board['mine']).data if board['mine'] else None,
        'hidden_count': board['hidden_count'],
        # Tên dễ trùng: kèm chức danh và email để biết rõ là ai.
        'members': [
            {
                'public_id': user.public_id,
                'name': user.full_name or user.email,
                'email': user.email,
                'position': getattr(getattr(user, 'recruiter_profile', None), 'position_title', '')
                or '',
                'access': str(member_access),
                'reviewed': reviewed,
                'is_me': user.pk == viewer.pk,
            }
            for user, member_access, reviewed in board['members']
        ],
        'links': ReviewLinkSerializer(board['links'], many=True).data,
        # `manage`: người tổ chức luôn sao chép, nhắc và thu hồi được link, kể cả khi vòng
        # chưa kết thúc hoặc hồ sơ đã có kết quả (lúc đó `proxy_review` tắt).
        'actions': {
            **round_actions(interview, access),
            'manage': access == InterviewAccess.ORGANIZER,
        },
    }


@extend_schema(
    tags=['messaging'],
    summary='Kết thúc sớm buổi phỏng vấn đang diễn ra',
    request=None,
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewEndView(InterviewWriteView):
    def post(self, request, public_id):
        end_interview(request.user, public_id)
        return Response(_presented(request, public_id))


@extend_schema(tags=['messaging'])
class InterviewReviewsView(InterviewWriteView):
    def get_throttles(self):
        return [] if self.request.method == 'GET' else super().get_throttles()

    @extend_schema(
        summary='Phiếu đánh giá, người chấm và link của một vòng phỏng vấn',
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request, public_id):
        return Response(board_payload(_round(request, public_id), request.user))

    @extend_schema(
        summary='HR nhập đánh giá thay người phỏng vấn',
        request=ProxyReviewSerializer,
        responses={201: ApplicationReviewSerializer},
    )
    def post(self, request, public_id):
        serializer = ProxyReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = save_proxy_review(request.user, public_id, serializer.validated_data)
        return Response(ApplicationReviewSerializer(review).data, status=status.HTTP_201_CREATED)


@extend_schema(
    tags=['messaging'],
    summary='Gửi hoặc sửa phiếu đánh giá của chính mình cho một vòng',
    request=ReviewSubmitSerializer,
    responses={200: ApplicationReviewSerializer},
)
class InterviewMyReviewView(InterviewWriteView):
    def put(self, request, public_id):
        serializer = ReviewSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = save_my_review(request.user, public_id, serializer.validated_data)
        return Response(ApplicationReviewSerializer(review).data)


@extend_schema(tags=['messaging'])
class InterviewProxyReviewView(InterviewWriteView):
    @extend_schema(
        summary='Sửa phiếu HR nhập thay',
        request=ProxyReviewSerializer,
        responses={200: ApplicationReviewSerializer},
    )
    def patch(self, request, public_id, review_id):
        serializer = ProxyReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = save_proxy_review(
            request.user, public_id, serializer.validated_data, review_id=review_id
        )
        return Response(ApplicationReviewSerializer(review).data)

    @extend_schema(summary='Xóa phiếu HR nhập thay', responses={204: None})
    def delete(self, request, public_id, review_id):
        delete_proxy_review(request.user, public_id, review_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=['messaging'],
    summary='Nhắc một người dự buổi chưa chấm vòng phỏng vấn (tối đa một lần mỗi 24 giờ)',
    request=InterviewReviewRemindSerializer,
    responses={204: None},
)
class InterviewReviewRemindView(InterviewWriteView):
    def post(self, request, public_id):
        serializer = InterviewReviewRemindSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        remind_reviewer(request.user, public_id, member=serializer.validated_data['member'])
        return Response(status=status.HTTP_204_NO_CONTENT)
