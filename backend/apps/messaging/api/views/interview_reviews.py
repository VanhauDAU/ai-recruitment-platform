"""Kết thúc sớm và đánh giá theo vòng phỏng vấn (ADR-0042)."""

from django.http import Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.response import Response

from apps.applications.api.serializers import (
    ApplicationReviewSerializer,
    ReviewLinkSerializer,
    ReviewSubmitSerializer,
    review_summary,
)
from apps.applications.services import review_page_url

from ...selectors import (
    CalendarScope,
    interview_review_board,
    recruiter_interviews_queryset,
    with_review_state,
)
from ...services import (
    add_evaluators,
    create_round_review_link,
    delete_proxy_review,
    end_interview,
    present_calendar_interview,
    remind_reviewer,
    revoke_round_review_link,
    round_actions,
    save_my_review,
    save_proxy_review,
)
from ..serializers import (
    InterviewEvaluatorsSerializer,
    InterviewReviewRemindSerializer,
    ProxyReviewSerializer,
    RoundReviewLinkCreateSerializer,
)
from .extras import InterviewWriteView


def _round(request, public_id):
    """Buổi người gọi tổ chức, dự, được mời chấm, hoặc (owner) của công ty."""
    queryset = recruiter_interviews_queryset(request.user, evaluating=True)
    interview = queryset.filter(public_id=public_id).first()
    if interview is None:
        company = recruiter_interviews_queryset(request.user, scope=CalendarScope.COMPANY)
        interview = company.filter(public_id=public_id).first()
    if interview is None:
        raise Http404
    return interview


def _presented(request, public_id):
    interview = with_review_state(
        recruiter_interviews_queryset(request.user, evaluating=True), request.user
    ).get(public_id=public_id)
    return present_calendar_interview(interview, request.user)


def board_payload(interview, viewer):
    access = interview.access_for(viewer)
    board = interview_review_board(interview, viewer, access)
    return {
        'summary': review_summary(board['reviews']),
        'results': ApplicationReviewSerializer(board['reviews'], many=True).data,
        'mine': ApplicationReviewSerializer(board['mine']).data if board['mine'] else None,
        'hidden_count': board['hidden_count'],
        'members': [
            {
                'public_id': user.public_id,
                'name': user.full_name or user.email,
                'access': str(member_access),
                'reviewed': reviewed,
                'is_me': user.pk == viewer.pk,
            }
            for user, member_access, reviewed in board['members']
        ],
        'links': ReviewLinkSerializer(board['links'], many=True).data,
        'actions': round_actions(interview, access),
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
    summary='Mời thêm đồng nghiệp chấm vòng phỏng vấn',
    request=InterviewEvaluatorsSerializer,
    responses={200: OpenApiTypes.OBJECT},
)
class InterviewEvaluatorsView(InterviewWriteView):
    def post(self, request, public_id):
        serializer = InterviewEvaluatorsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        add_evaluators(request.user, public_id, serializer.validated_data['users'])
        return Response(_presented(request, public_id))


@extend_schema(
    tags=['messaging'],
    summary='Tạo link chấm vòng phỏng vấn cho người ngoài (link chỉ trả về một lần)',
    request=RoundReviewLinkCreateSerializer,
    responses={
        201: inline_serializer(
            'RoundReviewLinkCreated',
            {'link': ReviewLinkSerializer(), 'url': serializers.URLField()},
        )
    },
)
class InterviewReviewLinksView(InterviewWriteView):
    def post(self, request, public_id):
        serializer = RoundReviewLinkCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        link, raw_token = create_round_review_link(
            request.user, public_id, serializer.validated_data
        )
        return Response(
            {'link': ReviewLinkSerializer(link).data, 'url': review_page_url(raw_token)},
            status=status.HTTP_201_CREATED,
        )


@extend_schema(
    tags=['messaging'],
    summary='Thu hồi link chấm vòng phỏng vấn',
    request=None,
    responses={200: ReviewLinkSerializer},
)
class InterviewReviewLinkRevokeView(InterviewWriteView):
    def post(self, request, public_id, link_public_id):
        link = revoke_round_review_link(request.user, public_id, link_public_id)
        return Response(ReviewLinkSerializer(link).data)


@extend_schema(
    tags=['messaging'],
    summary='Nhắc một người chưa chấm vòng phỏng vấn (tối đa một lần mỗi 24 giờ)',
    request=InterviewReviewRemindSerializer,
    responses={204: None},
)
class InterviewReviewRemindView(InterviewWriteView):
    def post(self, request, public_id):
        serializer = InterviewReviewRemindSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        remind_reviewer(
            request.user,
            public_id,
            member=serializer.validated_data['member'],
            link=serializer.validated_data['link'],
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
