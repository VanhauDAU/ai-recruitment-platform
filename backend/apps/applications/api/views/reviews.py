"""Phiếu đánh giá hồ sơ: mời chấm (link cá nhân), phiếu Sàng lọc, trang công khai cho
người giữ link (ADR-0043)."""

from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.translation import gettext as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import permissions, serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api.permissions import IsEmployer
from apps.employers.models import recruiter_company_role
from apps.employers.services import ensure_recruiter_candidate_data_access
from common.api.throttling import (
    ClientIPScopedRateThrottle,
    WriteScopedRateThrottle,
    with_default_throttles,
)

from ...models import Application, ApplicationReview
from ...selectors import (
    employer_application_queryset,
    recruiter_review_links_queryset,
    recruiter_reviews_queryset,
    review_contacts,
)
from ...services import (
    ReviewLinkRejected,
    ReviewLinkUnavailable,
    ReviewNotOpen,
    delete_screening_proxy_review,
    invite_reviewers,
    open_review_link,
    remind_application_review_link,
    review_link_cv_file,
    review_page_url,
    revoke_review_link,
    save_screening_proxy_review,
    save_screening_review,
    send_application_review_link,
    submit_review,
)
from ..serializers.reviews import (
    ApplicationReviewSerializer,
    ProxyReviewSerializer,
    ReviewLinkCreateSerializer,
    ReviewLinkSerializer,
    ReviewSubmitSerializer,
    review_summary,
    reviewer_payload,
)


def _application(request, public_id):
    ensure_recruiter_candidate_data_access(request.user)
    return get_object_or_404(employer_application_queryset(request.user), public_id=public_id)


def _round_of(application, round_id):
    if not round_id:
        return None
    interview = application.interviews.filter(public_id=round_id).first()
    if interview is None:
        raise ValidationError({'interview': _('Không tìm thấy vòng phỏng vấn.')})
    return interview


@extend_schema(tags=['applications'])
class RecruiterReviewLinkListCreateView(APIView):
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'review_link_create'
    permission_classes = [IsEmployer]

    def get_throttles(self):
        return [] if self.request.method == 'GET' else super().get_throttles()

    @extend_schema(
        summary='Các link chấm của hồ sơ (sàng lọc và các vòng)',
        responses={200: ReviewLinkSerializer(many=True)},
    )
    def get(self, request, public_id):
        application = _application(request, public_id)
        links = recruiter_review_links_queryset(application)
        return Response(ReviewLinkSerializer(links, many=True).data)

    @extend_schema(
        summary='Mời chấm hồ sơ hoặc một vòng: đồng nghiệp và/hoặc một người ngoài (link cá nhân)',
        request=ReviewLinkCreateSerializer,
        responses={
            201: inline_serializer(
                'ReviewInvitationResult',
                {
                    'results': inline_serializer(
                        'ReviewInvitation',
                        {
                            'link': ReviewLinkSerializer(),
                            'url': serializers.URLField(),
                            'created': serializers.BooleanField(),
                        },
                        many=True,
                    )
                },
            )
        },
    )
    def post(self, request, public_id):
        application = _application(request, public_id)
        serializer = ReviewLinkCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        interview = _round_of(application, data.pop('interview', ''))
        try:
            results = invite_reviewers(application, actor=request.user, interview=interview, **data)
        except ReviewLinkRejected as error:
            raise ValidationError({'detail': str(error)}) from error
        return Response(
            {
                'results': [
                    {
                        'link': ReviewLinkSerializer(link).data,
                        'url': review_page_url(raw_token),
                        'created': created,
                    }
                    for link, raw_token, created in results
                ]
            },
            status=status.HTTP_201_CREATED,
        )


@extend_schema(
    tags=['applications'],
    summary='Thu hồi link chấm',
    request=None,
    responses={200: ReviewLinkSerializer},
)
class RecruiterReviewLinkRevokeView(APIView):
    permission_classes = [IsEmployer]

    def post(self, request, public_id, link_public_id):
        application = _application(request, public_id)
        try:
            link = revoke_review_link(application, link_public_id=link_public_id)
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        return Response(ReviewLinkSerializer(link).data)


@extend_schema(
    tags=['applications'],
    summary='Nhắc người giữ link chưa chấm (email, thông báo cho đồng nghiệp; một lần mỗi 24 giờ)',
    request=None,
    responses={204: None},
)
class RecruiterReviewLinkRemindView(APIView):
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'review_link_create'
    permission_classes = [IsEmployer]

    def post(self, request, public_id, link_public_id):
        application = _application(request, public_id)
        try:
            remind_application_review_link(
                application, link_public_id=link_public_id, actor=request.user
            )
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        except ReviewLinkRejected as error:
            raise ValidationError({'detail': str(error)}) from error
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(
    tags=['applications'],
    summary='Gợi ý người ngoài công ty từng được mời chấm (tên, email)',
    parameters=[OpenApiParameter('q', str)],
    responses={
        200: inline_serializer(
            'ReviewContact',
            {
                'name': serializers.CharField(),
                'email': serializers.EmailField(),
                'last_invited_at': serializers.DateTimeField(),
            },
            many=True,
        )
    },
)
class RecruiterReviewContactsView(APIView):
    permission_classes = [IsEmployer]

    def get(self, request):
        company_id, _role = recruiter_company_role(request.user)
        if company_id is None:
            return Response([])
        return Response(review_contacts(company_id, request.query_params.get('q', '')))


@extend_schema(
    tags=['applications'],
    summary='Gửi link chấm đã có (tạo khi xuất lịch hoặc mời trước) qua email/thông báo',
    request=None,
    responses={204: None},
)
class RecruiterReviewLinkSendView(APIView):
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'review_link_create'
    permission_classes = [IsEmployer]

    def post(self, request, public_id, link_public_id):
        application = _application(request, public_id)
        try:
            send_application_review_link(
                application, link_public_id=link_public_id, actor=request.user
            )
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        except ReviewLinkRejected as error:
            raise ValidationError({'detail': str(error)}) from error
        return Response(status=status.HTTP_204_NO_CONTENT)


def _screening_payload(application, reviews, links, viewer):
    """Mục Sàng lọc: phiếu không gắn vòng, phiếu của chính người phụ trách và link sàng lọc."""
    screening = [review for review in reviews if review.interview_id is None]
    mine = next(
        (
            review
            for review in screening
            if review.source == ApplicationReview.Source.MEMBER and review.author_id == viewer.pk
        ),
        None,
    )
    open_application = application.status not in Application.TERMINAL_STATUSES
    owner = application.job.posted_by
    profile = getattr(owner, 'recruiter_profile', None) if owner else None
    members = (
        [
            {
                'public_id': owner.public_id,
                'name': owner.full_name or owner.email,
                'email': owner.email,
                'position': (profile.position_title or '') if profile else '',
                'access': 'organizer',
                'reviewed': any(
                    review.source == ApplicationReview.Source.MEMBER
                    and review.author_id == owner.pk
                    for review in screening
                ),
                'is_me': owner.pk == viewer.pk,
            }
        ]
        if owner
        else []
    )
    return {
        'summary': review_summary(screening),
        'members': members,
        'results': ApplicationReviewSerializer(screening, many=True).data,
        'mine': ApplicationReviewSerializer(mine).data if mine else None,
        'links': ReviewLinkSerializer(
            [link for link in links if link.interview_id is None], many=True
        ).data,
        'actions': {
            'review': open_application,
            'invite_reviewers': open_application,
            'proxy_review': open_application,
            'manage': owner is not None and owner.pk == viewer.pk,
        },
    }


@extend_schema(tags=['applications'])
class RecruiterApplicationReviewListView(APIView):
    throttle_classes = with_default_throttles(WriteScopedRateThrottle)
    throttle_scope = 'review_link_create'
    permission_classes = [IsEmployer]

    def get_throttles(self):
        return [] if self.request.method == 'GET' else super().get_throttles()

    @extend_schema(
        summary='Mọi phiếu của hồ sơ, tổng hợp, và mục Sàng lọc (phiếu của tôi, link, nhập thay)',
        responses={
            200: inline_serializer(
                'ApplicationReviewBoard',
                {
                    'summary': serializers.DictField(),
                    'results': ApplicationReviewSerializer(many=True),
                    'screening': serializers.DictField(),
                    'invited_rounds': serializers.ListField(child=serializers.CharField()),
                },
            )
        },
    )
    def get(self, request, public_id):
        application = _application(request, public_id)
        reviews = list(recruiter_reviews_queryset(application))
        links = list(recruiter_review_links_queryset(application))
        now = timezone.now()
        return Response(
            {
                'summary': review_summary(reviews),
                'results': ApplicationReviewSerializer(reviews, many=True).data,
                'screening': _screening_payload(application, reviews, links, request.user),
                'invited_rounds': sorted(
                    {
                        link.interview.public_id
                        for link in links
                        if link.interview_id and link.revoked_at is None and link.expires_at > now
                    }
                ),
            }
        )

    @extend_schema(
        summary='HR nhập thay phiếu Sàng lọc',
        request=ProxyReviewSerializer,
        responses={201: ApplicationReviewSerializer},
    )
    def post(self, request, public_id):
        application = _application(request, public_id)
        serializer = ProxyReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = save_screening_proxy_review(
            application, changed_by=request.user, data=serializer.validated_data
        )
        return Response(ApplicationReviewSerializer(review).data, status=status.HTTP_201_CREATED)


@extend_schema(
    tags=['applications'],
    summary='Gửi hoặc sửa phiếu Sàng lọc của chính người phụ trách',
    request=ReviewSubmitSerializer,
    responses={200: ApplicationReviewSerializer},
)
class RecruiterScreeningReviewView(APIView):
    permission_classes = [IsEmployer]

    def put(self, request, public_id):
        application = _application(request, public_id)
        serializer = ReviewSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = save_screening_review(
            application, changed_by=request.user, data=serializer.validated_data
        )
        return Response(ApplicationReviewSerializer(review).data)


@extend_schema(tags=['applications'])
class RecruiterScreeningProxyReviewView(APIView):
    permission_classes = [IsEmployer]

    @extend_schema(
        summary='Sửa phiếu Sàng lọc HR nhập thay',
        request=ProxyReviewSerializer,
        responses={200: ApplicationReviewSerializer},
    )
    def patch(self, request, public_id, review_id):
        application = _application(request, public_id)
        serializer = ProxyReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            review = save_screening_proxy_review(
                application,
                changed_by=request.user,
                data=serializer.validated_data,
                review_id=review_id,
            )
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        return Response(ApplicationReviewSerializer(review).data)

    @extend_schema(summary='Xóa phiếu Sàng lọc HR nhập thay', responses={204: None})
    def delete(self, request, public_id, review_id):
        application = _application(request, public_id)
        try:
            delete_screening_proxy_review(application, changed_by=request.user, review_id=review_id)
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        return Response(status=status.HTTP_204_NO_CONTENT)


class PublicApplicationReviewView(APIView):
    """Bearer endpoint for invited reviewers; bad, expired and revoked links all 404."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ClientIPScopedRateThrottle]
    throttle_scope = 'application_review'

    def get_throttles(self):
        if self.request.method == 'PUT':
            self.throttle_scope = 'application_review_submit'
        return super().get_throttles()

    @extend_schema(
        summary='Người được mời xem CV đã nộp (bản dựng hoặc tệp gốc) và hồ sơ trích xuất',
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request, token):
        try:
            link = open_review_link(token, request=request)
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        return Response(reviewer_payload(link, request))

    @extend_schema(
        summary='Gửi hoặc cập nhật phiếu đánh giá',
        request=ReviewSubmitSerializer,
        responses={200: ApplicationReviewSerializer},
    )
    def put(self, request, token):
        serializer = ReviewSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            review = submit_review(token, **serializer.validated_data)
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        except ReviewNotOpen as error:
            raise ValidationError({'detail': str(error)}) from error
        return Response(ApplicationReviewSerializer(review).data)


@extend_schema(
    tags=['applications'],
    summary='Tệp CV gốc (PDF) cho người giữ link mời đánh giá',
    responses={(200, 'application/pdf'): OpenApiTypes.BINARY},
)
class PublicApplicationReviewCvFileView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ClientIPScopedRateThrottle]
    throttle_scope = 'application_review'

    def get(self, request, token):
        try:
            _application, stream = review_link_cv_file(token)
        except ReviewLinkUnavailable as error:
            raise Http404 from error
        if stream is None:
            raise Http404
        response = FileResponse(stream, content_type='application/pdf')
        response['Cache-Control'] = 'private, no-store'
        return response
