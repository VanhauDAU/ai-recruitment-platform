"""Báo cáo tổng hợp các vòng phỏng vấn và đánh giá của ứng viên (Excel 3 trang tính & PDF A4).

Phục vụ HR phụ trách xuất báo cáo cho một hoặc nhiều ứng viên để so sánh tổng quan, xem
tiến độ từng vòng phỏng vấn và đọc đầy đủ nhận xét (đề xuất, số sao, điểm mạnh, điều còn
băn khoăn) của từng người đánh giá ở cả chặng Sàng lọc hồ sơ lẫn các vòng phỏng vấn.
"""

from __future__ import annotations

import base64
from collections import defaultdict
from uuid import uuid4

from django.core.cache import cache
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.text import slugify
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy
from rest_framework.exceptions import ValidationError

from apps.messaging.models import InterviewAppointment
from common.files.xlsx_report import (
    DATETIME,
    INT,
    LOGO_PATH,
    Column,
    Sheet,
    brand_site,
    build_report_xlsx,
    exported_at_text,
)
from common.pdf.browser import PdfRenderingError, render_html_pdf
from common.vietnam_time import vietnam_now, vietnam_today

from ..models import ApplicationReview, ApplicationReviewLink

INTERVIEW_REPORT_LIMIT = 100
REPORT_PDF_TTL_SECONDS = 15 * 60

Status = InterviewAppointment.Status
INACTIVE_ROUND_STATUSES = {Status.CANCELLED, Status.DECLINED}
SUPPORTIVE_RECOMMENDATIONS = {
    ApplicationReview.Recommendation.STRONG_YES,
    ApplicationReview.Recommendation.YES,
}

DISPLAY_STATUS_LABELS = {
    'awaiting': gettext_lazy('Chờ ứng viên xác nhận'),
    'confirmed': gettext_lazy('Đã xác nhận'),
    'ongoing': gettext_lazy('Đang diễn ra'),
    'done': gettext_lazy('Đã diễn ra'),
    'reschedule_requested': gettext_lazy('Ứng viên xin đổi giờ'),
    'declined': gettext_lazy('Ứng viên từ chối'),
    'cancelled': gettext_lazy('Đã hủy'),
    'superseded': gettext_lazy('Đã đổi giờ'),
    'expired': gettext_lazy('Quá giờ chưa trả lời'),
}

MODE_LABELS = {
    'onsite': gettext_lazy('Trực tiếp'),
    'online': gettext_lazy('Trực tuyến'),
    'phone': gettext_lazy('Điện thoại'),
}

AI_LEVEL_LABELS = {
    'high': gettext_lazy('Cao'),
    'medium': gettext_lazy('Trung bình'),
    'low': gettext_lazy('Thấp'),
}


def _pdf_job_key(token):
    return f'interview-report-pdf:{token}'


def request_interview_report_pdf(user_id, document, filename):
    """Lưu tài liệu báo cáo vào cache và trả token để worker Chromium render PDF."""
    token = uuid4().hex
    cache.set(
        _pdf_job_key(token),
        {
            'status': 'pending',
            'user_id': user_id,
            'document': document,
            'filename': filename,
        },
        REPORT_PDF_TTL_SECONDS,
    )
    return token


def read_pending_interview_report_pdf(token):
    return cache.get(_pdf_job_key(token))


def interview_report_pdf_job(user_id, token):
    """Chỉ trả kết quả PDF cho đúng người đã yêu cầu xuất (chặn truy cập chéo PII)."""
    job = cache.get(_pdf_job_key(token))
    return job if job and job.get('user_id') == user_id else None


def finish_interview_report_pdf(token, user_id, pdf, filename):
    cache.set(
        _pdf_job_key(token),
        {'status': 'ready', 'user_id': user_id, 'pdf': pdf, 'filename': filename},
        REPORT_PDF_TTL_SECONDS,
    )


def fail_interview_report_pdf(token, user_id):
    cache.set(
        _pdf_job_key(token),
        {'status': 'failed', 'user_id': user_id},
        REPORT_PDF_TTL_SECONDS,
    )


def _user_name(user):
    return ((user.full_name or '').strip() or user.email) if user else ''


def _candidate_name(application):
    return (
        (application.contact_name or '').strip()
        or _user_name(application.candidate)
        or application.public_id
    )


def _candidate_contact(application):
    email = (application.contact_email or application.candidate.email or '').strip()
    phone = (application.contact_phone or '').strip()
    return ' · '.join(part for part in (email, phone) if part)


def _ai_match_text(application):
    score = getattr(application, 'ai_match_score', None)
    if score is None:
        return ''
    level = getattr(application, 'ai_match_level', '') or ''
    level_label = str(AI_LEVEL_LABELS.get(level, ''))
    score_int = round(float(score))
    return f'{score_int}/100 ({level_label})' if level_label else f'{score_int}/100'


def _review_stats(reviews):
    total = len(reviews)
    counts = {
        value: sum(1 for item in reviews if item.recommendation == value)
        for value, _label in ApplicationReview.Recommendation.choices
    }
    ratings = [item.rating for item in reviews if item.rating is not None]
    avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None
    supportive = sum(1 for item in reviews if item.recommendation in SUPPORTIVE_RECOMMENDATIONS)
    return {
        'total': total,
        'avg_rating': avg_rating,
        'supportive': supportive,
        'counts': counts,
    }


def _stats_text(stats, *, include_supportive=False):
    if not stats['total']:
        return ''
    parts = [_('%(count)s phiếu') % {'count': stats['total']}]
    if stats['avg_rating'] is not None:
        parts.append(f'★{stats["avg_rating"]:.1f}'.replace('.', ','))
    if include_supportive:
        parts.append(
            _('%(ok)s/%(total)s ủng hộ') % {'ok': stats['supportive'], 'total': stats['total']}
        )
    breakdown = [
        f'{stats["counts"][value]} {label}'
        for value, label in ApplicationReview.Recommendation.choices
        if stats['counts'].get(value)
    ]
    if breakdown:
        parts.append(', '.join(breakdown))
    return ' · '.join(parts)


def _reviewer_info(review):
    if review.source == ApplicationReview.Source.LINK:
        link = review.link
        name = (link.reviewer_name if link else '') or review.reviewer_name or _('Người chấm')
        email = (link.email if link else '') or ''
        role_label = _('Người chấm qua link')
        display = f'{name} ({email})' if email else name
        return name, display, role_label, email
    if review.source == ApplicationReview.Source.PROXY:
        name = (review.reviewer_name or '').strip() or _('Người nhận xét')
        return name, name, _('HR nhập thay'), ''
    name = _user_name(review.author) or _('HR phụ trách')
    return name, name, _('HR phụ trách'), (review.author.email if review.author else '')


def _serialize_review(review, *, stage_label, stage_kind):
    name, display, role_label, email = _reviewer_info(review)
    submitted_at = review.submitted_at
    return {
        'stage_label': stage_label,
        'stage_kind': stage_kind,
        'reviewer_name': name,
        'reviewer_display': display,
        'reviewer_role': role_label,
        'reviewer_email': email,
        'recommendation': review.recommendation,
        'recommendation_label': str(review.get_recommendation_display()),
        'rating': review.rating,
        'strengths': (review.strengths or '').strip(),
        'concerns': (review.concerns or '').strip(),
        'submitted_at': submitted_at.isoformat() if submitted_at else '',
        'submitted_at_text': (
            vietnam_now(submitted_at).strftime('%H:%M %d/%m/%Y') if submitted_at else ''
        ),
    }


def _pending_reviewer_names(links):
    names = []
    for link in links:
        if hasattr(link, 'review'):
            continue
        label = (link.reviewer_name or '').strip() or link.email or _('Người chấm')
        if link.email and link.reviewer_name:
            label = f'{link.reviewer_name} ({link.email})'
        names.append(label)
    return names


def _round_time_text(interview):
    start_vn = vietnam_now(interview.starts_at)
    end_vn = vietnam_now(interview.ends_at)
    if start_vn.date() == end_vn.date():
        return f'{start_vn:%d/%m/%Y} · {start_vn:%H:%M}–{end_vn:%H:%M}'
    return f'{start_vn:%H:%M %d/%m/%Y} – {end_vn:%H:%M %d/%m/%Y}'


def _round_place_text(interview):
    mode = str(MODE_LABELS.get(interview.mode, interview.mode))
    detail = (interview.meeting_url or interview.location or '').strip()
    return f'{mode} · {detail}' if detail else mode


def _load_related(applications):
    """Tải toàn bộ vòng phỏng vấn, phiếu đánh giá và link chấm trong 3 query phẳng."""
    app_ids = [item.pk for item in applications]
    if not app_ids:
        return {}, {}, {}
    interviews_by_app = defaultdict(list)
    for item in (
        InterviewAppointment.objects.filter(application_id__in=app_ids)
        .exclude(status=Status.SUPERSEDED)
        .order_by('starts_at', 'pk')
    ):
        interviews_by_app[item.application_id].append(item)

    reviews_by_app = defaultdict(list)
    for review in (
        ApplicationReview.objects.filter(application_id__in=app_ids)
        .select_related('author', 'link')
        .order_by('submitted_at', 'pk')
    ):
        reviews_by_app[review.application_id].append(review)

    links_by_app = defaultdict(list)
    for link in (
        ApplicationReviewLink.objects.filter(application_id__in=app_ids, revoked_at__isnull=True)
        .select_related('review')
        .order_by('created_at', 'pk')
    ):
        links_by_app[link.application_id].append(link)

    return interviews_by_app, reviews_by_app, links_by_app


def _round_label(interview, number):
    base = _('Vòng %(number)s') % {'number': number}
    return f'{base} · {interview.round_name}' if interview.round_name else base


def report_filename_stem(applications):
    today = vietnam_today().strftime('%Y-%m-%d')
    if len(applications) == 1:
        name_slug = slugify(_candidate_name(applications[0]))[:40] or applications[0].public_id
        return f'bao-cao-phong-van-{name_slug}-{today}'
    return f'bao-cao-phong-van-{len(applications)}-ung-vien-{today}'


def prepare_interview_report(
    applications,
    *,
    exporter,
    company_name='',
    scope_label='',
    include_private_notes=True,
    include_cancelled_rounds=True,
    total_matched=None,
    now=None,
):
    """Dựng tài liệu JSON thuần cho cả Excel 3 trang tính và PDF A4."""
    now = now or timezone.now()
    applications = list(applications)
    interviews_by_app, reviews_by_app, links_by_app = _load_related(applications)

    candidate_docs = []
    total_rounds = 0
    total_done_rounds = 0
    total_reviews = 0
    all_ratings = []
    overall_counts = {value: 0 for value, _label in ApplicationReview.Recommendation.choices}

    for application in applications:
        raw_rounds = interviews_by_app.get(application.pk, [])
        all_reviews = reviews_by_app.get(application.pk, [])
        all_links = links_by_app.get(application.pk, [])

        screening_reviews = [r for r in all_reviews if r.interview_id is None]
        screening_links = [lnk for lnk in all_links if lnk.interview_id is None]
        screening_stats = _review_stats(screening_reviews)
        screening_pending = _pending_reviewer_names(screening_links)

        reviews_by_round = defaultdict(list)
        for review in all_reviews:
            if review.interview_id is not None:
                reviews_by_round[review.interview_id].append(review)

        links_by_round = defaultdict(list)
        for link in all_links:
            if link.interview_id is not None:
                links_by_round[link.interview_id].append(link)

        round_docs = []
        round_reviews_flat = []
        done_count = 0
        for number, interview in enumerate(raw_rounds, start=1):
            if not include_cancelled_rounds and interview.status in INACTIVE_ROUND_STATUSES:
                continue
            label = _round_label(interview, number)
            display_code = interview.display_status(now)
            if display_code == 'done':
                done_count += 1
            r_reviews = reviews_by_round.get(interview.pk, [])
            r_links = links_by_round.get(interview.pk, [])
            r_stats = _review_stats(r_reviews)
            r_pending = _pending_reviewer_names(r_links)
            round_reviews_flat.extend(r_reviews)

            expected_total = len(r_reviews) + len(r_pending)
            progress = (
                _('%(done)s/%(total)s đã chấm') % {'done': len(r_reviews), 'total': expected_total}
                if expected_total
                else _('Chưa có phiếu')
            )
            if r_pending:
                progress = f'{progress} · ' + _('Chưa chấm: %(names)s') % {
                    'names': ', '.join(r_pending)
                }

            round_docs.append(
                {
                    'public_id': interview.public_id,
                    'number': number,
                    'label': label,
                    'starts_at': interview.starts_at.isoformat(),
                    'time_text': _round_time_text(interview),
                    'duration_minutes': interview.duration_minutes,
                    'mode_label': str(MODE_LABELS.get(interview.mode, interview.mode)),
                    'place_text': _round_place_text(interview),
                    'status': interview.status,
                    'display_status': display_code,
                    'display_status_label': str(
                        DISPLAY_STATUS_LABELS.get(display_code, display_code)
                    ),
                    'candidate_note': (interview.candidate_note or '').strip(),
                    'note': (interview.note or '').strip(),
                    'internal_note': (
                        (interview.internal_note or '').strip() if include_private_notes else ''
                    ),
                    'progress_text': progress,
                    'pending_reviewers': r_pending,
                    'stats': r_stats,
                    'summary_text': _stats_text(r_stats),
                    'reviews': [
                        _serialize_review(review, stage_label=label, stage_kind='round')
                        for review in r_reviews
                    ],
                }
            )

        interview_stats = _review_stats(round_reviews_flat)
        combined_reviews = [*screening_reviews, *round_reviews_flat]
        combined_stats = _review_stats(combined_reviews)

        total_rounds += len(round_docs)
        total_done_rounds += done_count
        total_reviews += combined_stats['total']
        for value, count in combined_stats['counts'].items():
            overall_counts[value] += count
        for review in combined_reviews:
            if review.rating is not None:
                all_ratings.append(review.rating)

        rounds_overview = (
            _('%(total)s vòng (%(done)s đã diễn ra)')
            % {'total': len(round_docs), 'done': done_count}
            if round_docs
            else _('Chưa có lịch')
        )

        candidate_docs.append(
            {
                'public_id': application.public_id,
                'candidate_name': _candidate_name(application),
                'contact': _candidate_contact(application),
                'job_title': application.job.title,
                'status': application.status,
                'status_label': str(application.get_status_display()),
                'applied_at': application.applied_at.isoformat(),
                'applied_at_text': vietnam_now(application.applied_at).strftime('%H:%M %d/%m/%Y'),
                'ai_match_text': _ai_match_text(application),
                'private_note': (
                    (application.employer_note or '').strip() if include_private_notes else ''
                ),
                'rounds_count': len(round_docs),
                'done_rounds_count': done_count,
                'rounds_overview': rounds_overview,
                'screening': {
                    'stats': screening_stats,
                    'summary_text': _stats_text(screening_stats),
                    'pending_reviewers': screening_pending,
                    'reviews': [
                        _serialize_review(
                            review, stage_label=str(_('Sàng lọc hồ sơ')), stage_kind='screening'
                        )
                        for review in screening_reviews
                    ],
                },
                'interviews_stats': interview_stats,
                'interviews_summary_text': _stats_text(interview_stats),
                'overall_stats': combined_stats,
                'overall_summary_text': _stats_text(combined_stats, include_supportive=True),
                'rounds': round_docs,
            }
        )

    matched = total_matched if total_matched is not None else len(applications)
    avg_all = round(sum(all_ratings) / len(all_ratings), 1) if all_ratings else None
    exporter_name = _user_name(exporter)
    title = (
        _('Báo cáo phỏng vấn & đánh giá — %(name)s') % {'name': candidate_docs[0]['candidate_name']}
        if len(candidate_docs) == 1
        else _('Báo cáo tổng hợp phỏng vấn & đánh giá ứng viên')
    )
    meta = [
        (str(_('Đơn vị')), company_name or str(_('Nhà tuyển dụng trên ProCV'))),
        (str(_('Phạm vi')), scope_label or str(_('Theo bộ lọc đang chọn'))),
        (str(_('Người xuất')), exporter_name),
        (str(_('Thời gian xuất')), exported_at_text(now)),
        (
            str(_('Quy mô báo cáo')),
            str(
                _('%(apps)s ứng viên · %(rounds)s vòng phỏng vấn · %(reviews)s phiếu đánh giá')
                % {
                    'apps': len(candidate_docs),
                    'rounds': total_rounds,
                    'reviews': total_reviews,
                }
            ),
        ),
    ]
    note = (
        str(
            _('Chỉ xuất %(limit)s hồ sơ đầu tiên trong %(total)s hồ sơ khớp điều kiện.')
            % {'limit': INTERVIEW_REPORT_LIMIT, 'total': matched}
        )
        if matched > len(candidate_docs)
        else ''
    )

    return {
        'title': str(title),
        'company_name': company_name or str(_('Nhà tuyển dụng trên ProCV')),
        'exported_at': exported_at_text(now),
        'exporter_name': exporter_name,
        'include_private_notes': include_private_notes,
        'include_cancelled_rounds': include_cancelled_rounds,
        'meta': meta,
        'note': note,
        'totals': {
            'applications': len(candidate_docs),
            'rounds': total_rounds,
            'done_rounds': total_done_rounds,
            'reviews': total_reviews,
            'avg_rating': avg_all,
            'avg_rating_text': f'{avg_all:.1f}'.replace('.', ',') if avg_all is not None else '—',
            'counts': overall_counts,
        },
        'candidates': candidate_docs,
    }


def build_interview_report_xlsx(document):
    """Xuất Excel 3 trang tính chuẩn ProCV: Tổng quan, Chi tiết các vòng, Chi tiết nhận xét."""
    include_notes = document.get('include_private_notes', True)
    meta = document['meta']
    note = document.get('note', '')

    overview_columns = [
        Column(str(_('Ứng viên'))),
        Column(str(_('Liên hệ'))),
        Column(str(_('Tin tuyển dụng'))),
        Column(str(_('Trạng thái hồ sơ'))),
        Column(str(_('Ngày ứng tuyển')), DATETIME),
        Column(str(_('Điểm AI (tham khảo)'))),
        Column(str(_('Đánh giá hồ sơ (Sàng lọc)'))),
        Column(str(_('Các vòng phỏng vấn'))),
        Column(str(_('Đánh giá phỏng vấn'))),
        Column(str(_('Tổng hợp tất cả phiếu'))),
    ]
    if include_notes:
        overview_columns.append(Column(str(_('Ghi chú riêng của HR'))))

    overview_rows = []
    round_rows = []
    review_rows = []

    for candidate in document['candidates']:
        row = [
            candidate['candidate_name'],
            candidate['contact'] or '—',
            candidate['job_title'],
            candidate['status_label'],
            candidate['applied_at'],
            candidate['ai_match_text'] or '—',
            candidate['screening']['summary_text'] or str(_('Chưa chấm')),
            candidate['rounds_overview'],
            candidate['interviews_summary_text'] or str(_('Chưa chấm')),
            candidate['overall_summary_text'] or str(_('Chưa có phiếu')),
        ]
        if include_notes:
            row.append(candidate['private_note'] or '')
        overview_rows.append(row)

        for review in candidate['screening']['reviews']:
            review_rows.append(
                [
                    candidate['candidate_name'],
                    candidate['job_title'],
                    review['stage_label'],
                    review['reviewer_display'],
                    review['reviewer_role'],
                    review['recommendation_label'],
                    review['rating'],
                    review['strengths'],
                    review['concerns'],
                    review['submitted_at'],
                ]
            )

        for rnd in candidate['rounds']:
            r_row = [
                candidate['candidate_name'],
                candidate['job_title'],
                rnd['label'],
                rnd['time_text'],
                rnd['duration_minutes'],
                rnd['place_text'],
                rnd['display_status_label'],
                rnd['candidate_note'],
                rnd['progress_text'],
                rnd['summary_text'] or str(_('Chưa có phiếu')),
            ]
            if include_notes:
                r_row.append(rnd['internal_note'])
            round_rows.append(r_row)

            for review in rnd['reviews']:
                review_rows.append(
                    [
                        candidate['candidate_name'],
                        candidate['job_title'],
                        review['stage_label'],
                        review['reviewer_display'],
                        review['reviewer_role'],
                        review['recommendation_label'],
                        review['rating'],
                        review['strengths'],
                        review['concerns'],
                        review['submitted_at'],
                    ]
                )

    round_columns = [
        Column(str(_('Ứng viên'))),
        Column(str(_('Tin tuyển dụng'))),
        Column(str(_('Vòng phỏng vấn'))),
        Column(str(_('Thời gian'))),
        Column(str(_('Thời lượng (phút)')), INT),
        Column(str(_('Hình thức & Địa điểm / Link'))),
        Column(str(_('Trạng thái vòng'))),
        Column(str(_('Lời nhắn ứng viên'))),
        Column(str(_('Tiến độ chấm'))),
        Column(str(_('Tổng hợp điểm vòng'))),
    ]
    if include_notes:
        round_columns.append(Column(str(_('Ghi chú nội bộ'))))

    review_columns = [
        Column(str(_('Ứng viên'))),
        Column(str(_('Tin tuyển dụng'))),
        Column(str(_('Chặng đánh giá'))),
        Column(str(_('Người đánh giá'))),
        Column(str(_('Vai trò'))),
        Column(str(_('Đề xuất'))),
        Column(str(_('Số sao')), INT),
        Column(str(_('Điểm mạnh'))),
        Column(str(_('Điều còn băn khoăn'))),
        Column(str(_('Thời gian gửi')), DATETIME),
    ]

    sheets = [
        Sheet(
            name=str(_('Tổng quan ứng viên')),
            title=document['title'],
            columns=overview_columns,
            rows=overview_rows,
            meta=meta,
            note=note,
        ),
        Sheet(
            name=str(_('Chi tiết các vòng')),
            title=str(_('Chi tiết các vòng phỏng vấn')),
            columns=round_columns,
            rows=round_rows,
            meta=meta,
            note=str(_('Không có vòng phỏng vấn nào trong phạm vi báo cáo.'))
            if not round_rows
            else '',
        ),
        Sheet(
            name=str(_('Chi tiết nhận xét')),
            title=str(_('Chi tiết nhận xét của từng người đánh giá')),
            columns=review_columns,
            rows=review_rows,
            meta=meta,
            note=str(_('Chưa có phiếu đánh giá nào trong phạm vi báo cáo.'))
            if not review_rows
            else '',
        ),
    ]
    return build_report_xlsx(sheets)


def _logo_data_uri():
    if not LOGO_PATH.exists():
        return ''
    encoded = base64.b64encode(LOGO_PATH.read_bytes()).decode('ascii')
    return f'data:image/png;base64,{encoded}'


def build_interview_report_pdf(document):
    """Dựng PDF A4 dọc cho báo cáo phỏng vấn & đánh giá bằng Chromium."""
    html = render_to_string(
        'applications/interview_report_pdf.html',
        {
            **document,
            'brand': 'ProCV',
            'site': brand_site(),
            'logo_data_uri': _logo_data_uri(),
        },
    )
    try:
        return render_html_pdf(html)
    except PdfRenderingError as error:
        raise ValidationError(
            {'detail': _('Chưa tạo được PDF, hãy thử lại sau ít phút.')}
        ) from error
