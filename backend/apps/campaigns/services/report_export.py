"""Campaign report files: Excel workbook and a self-contained PDF.

Both hold aggregate figures only (no candidate personal data), so exporting
needs the workspace gate but not candidate-data access.
"""

from uuid import uuid4

from django.core.cache import cache
from django.template.loader import render_to_string
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy
from rest_framework.exceptions import ValidationError

from common.files.xlsx_report import (
    DATE,
    INT,
    MONEY,
    PERCENT,
    Column,
    Sheet,
    build_report_xlsx,
    exported_at_text,
)
from common.pdf.browser import PdfRenderingError, render_html_pdf

from .health import HEALTH_STATUS_LABELS, campaign_health

STAGE_LABELS = {
    'applied': gettext_lazy('Ứng tuyển'),
    'viewed': gettext_lazy('Đã xem'),
    'shortlisted': gettext_lazy('Phù hợp'),
    'interviewed': gettext_lazy('Phỏng vấn'),
    'accepted': gettext_lazy('Trúng tuyển'),
}
JOB_STATUS = {
    'draft': gettext_lazy('Nháp'),
    'active': gettext_lazy('Đang tuyển'),
    'closed': gettext_lazy('Ngừng tuyển'),
}
REPORT_CONTENT_TYPES = {
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'pdf': 'application/pdf',
}


# PDF chạy Chromium trong worker (queue cv-export), không trong request
# gunicorn; trạng thái và tệp nằm trong cache theo token, gắn với chiến dịch.
REPORT_PDF_TTL_SECONDS = 15 * 60


def _pdf_job_key(token):
    return f'campaign-report-pdf:{token}'


def request_campaign_report_pdf(campaign):
    """Mark a PDF report as pending and return its polling token.

    The API view queues ``render_campaign_report_pdf`` after commit: the task
    reads selectors, which services may not import (import-linter layers).
    """
    token = uuid4().hex
    cache.set(
        _pdf_job_key(token),
        {'status': 'pending', 'campaign_id': campaign.pk},
        REPORT_PDF_TTL_SECONDS,
    )
    return token


def campaign_report_pdf_job(campaign, token):
    """``{'status', ...}`` of a queued PDF of ``campaign``, or ``None`` if unknown/expired."""
    job = cache.get(_pdf_job_key(token))
    return job if job and job['campaign_id'] == campaign.pk else None


def finish_campaign_report_pdf(token, campaign_id, pdf):
    cache.set(
        _pdf_job_key(token),
        {'status': 'ready', 'campaign_id': campaign_id, 'pdf': pdf},
        REPORT_PDF_TTL_SECONDS,
    )


def fail_campaign_report_pdf(token, campaign_id):
    cache.set(
        _pdf_job_key(token),
        {'status': 'failed', 'campaign_id': campaign_id},
        REPORT_PDF_TTL_SECONDS,
    )


def _period(campaign):
    start = campaign.start_date.strftime('%d/%m/%Y') if campaign.start_date else _('khi kích hoạt')
    if campaign.is_continuous:
        return _('Từ %(start)s, tuyển liên tục') % {'start': start}
    end = campaign.target_date.strftime('%d/%m/%Y') if campaign.target_date else _('chưa đặt')
    return _('Từ %(start)s đến %(end)s') % {'start': start, 'end': end}


def campaign_report_file(campaign, file_format, *, channels, daily, jobs):
    """(content, content_type) of the report; ``file_format`` is ``xlsx`` or ``pdf``.

    ``channels``, ``daily`` and ``jobs`` come from the campaign selectors
    (``campaign_channel_report``, ``daily_applications``, ``report_jobs``).
    """
    report = {
        'campaign': campaign,
        'period': _period(campaign),
        'active_days': round(campaign.active_seconds() / 86400, 1),
        'health': campaign_health(campaign),
        'channels': channels,
        'daily': daily,
        'jobs': jobs,
    }
    if file_format == 'pdf':
        try:
            content = build_pdf(report)
        except PdfRenderingError as error:
            raise ValidationError(
                {'detail': _('Chưa tạo được PDF, hãy thử lại sau ít phút.')}
            ) from error
    else:
        content = build_xlsx(report)
    return content, REPORT_CONTENT_TYPES[file_format]


def _overview_rows(report):
    campaign, health = report['campaign'], report['health']
    budget = health['budget']
    return [
        (_('Chiến dịch'), campaign.name),
        (_('Mã'), campaign.public_id),
        (_('Thời gian'), report['period']),
        (_('Tình trạng'), str(HEALTH_STATUS_LABELS.get(health['status'], ''))),
        (_('Chỉ tiêu (người)'), health['headcount']),
        (_('Đã tuyển (người)'), health['accepted']),
        (_('Dự báo tuyển được (người)'), health['forecast']),
        (_('Hồ sơ cần mỗi ngày để kịp'), health['required_velocity']),
        (_('Tổng hồ sơ'), health['applications']),
        (_('Hồ sơ mỗi ngày (7 ngày gần nhất)'), health['velocity_7d']),
        (_('Thời gian xem hồ sơ (trung vị, giờ)'), health['response']['median_hours_to_view']),
        (_('Hồ sơ được xem trong 48 giờ (%)'), health['response']['viewed_within_48h_percent']),
        (_('Hồ sơ chờ quá 48 giờ'), health['response']['backlog']),
        (_('Đã chi (VNĐ)'), budget['spent']),
        (_('Ngân sách tối đa (VNĐ)'), budget['budget_max']),
        (_('Ngân sách đã dùng (%)'), budget['used_percent']),
        (_('Xuất lúc'), exported_at_text()),
    ]


def _vi_number(value):
    """Số trong bảng Tổng quan (cột chữ): 1.250.000 và 6,74 theo cách viết tiếng Việt."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return value
    text = f'{value:,.2f}'.rstrip('0').rstrip('.') if isinstance(value, float) else f'{value:,}'
    return text.replace(',', '_').replace('.', ',').replace('_', '.')


def build_xlsx(report):
    campaign = report['campaign']
    meta = [
        (_('Đơn vị'), campaign.company.display_name),
        (_('Chiến dịch'), f'{campaign.name} ({campaign.public_id})'),
        (_('Thời gian chạy'), report['period']),
        (_('Thời gian xuất'), exported_at_text()),
    ]

    def sheet(name, title, columns, rows):
        return Sheet(
            name=name, title=f'{title} · {campaign.name}', columns=columns, rows=rows, meta=meta
        )

    # Bỏ tên/mã/thời gian (đã ở khối thông tin) và dòng "Xuất lúc" của bản PDF.
    overview = [(label, _vi_number(value)) for label, value in _overview_rows(report)[3:-1]]
    return build_report_xlsx(
        [
            sheet(
                _('Tổng quan'),
                _('Báo cáo chiến dịch tuyển dụng'),
                [Column(_('Chỉ số')), Column(_('Giá trị'))],
                overview,
            ),
            sheet(
                _('Phễu'),
                _('Phễu tuyển dụng'),
                [
                    Column(_('Bước')),
                    Column(_('Số hồ sơ'), INT),
                    Column(_('So với ứng tuyển'), PERCENT),
                ],
                [
                    (str(STAGE_LABELS[row['stage']]), row['count'], row['percent_of_applications'])
                    for row in report['health']['funnel']
                ],
            ),
            sheet(
                _('Nguồn và chi phí'),
                _('Nguồn ứng viên và chi phí'),
                [
                    Column(_('Nguồn')),
                    Column(_('Người bấm'), INT),
                    Column(_('Hồ sơ'), INT),
                    Column(_('Tỷ lệ nộp'), PERCENT),
                    Column(_('Trúng tuyển'), INT),
                    Column(_('Đã chi'), MONEY),
                    Column(_('Chi phí/hồ sơ'), MONEY),
                    Column(_('Chi phí/trúng tuyển'), MONEY),
                ],
                [
                    (
                        row['label'],
                        row['unique_clicks'],
                        row['applications'],
                        row['apply_rate'],
                        row['hires'],
                        row['cost'],
                        row['cost_per_application'],
                        row['cost_per_hire'],
                    )
                    for row in report['channels']['rows']
                ],
            ),
            sheet(
                _('Theo ngày'),
                _('Hồ sơ nhận theo ngày'),
                [Column(_('Ngày'), DATE), Column(_('Hồ sơ'), INT)],
                [(row['date'], row['applications']) for row in report['daily']],
            ),
            sheet(
                _('Tin tuyển dụng'),
                _('Tin tuyển dụng trong chiến dịch'),
                [
                    Column(_('Tin')),
                    Column(_('Trạng thái')),
                    Column(_('Cần tuyển'), INT),
                    Column(_('Hạn nộp'), DATE),
                    Column(_('Hồ sơ'), INT),
                    Column(_('Trúng tuyển'), INT),
                ],
                [
                    (
                        job['title'],
                        str(JOB_STATUS.get(job['status'], job['status'])),
                        job['number_of_vacancies'],
                        job['deadline'],
                        job['current_applications'],
                        job['hires'],
                    )
                    for job in report['jobs']
                ],
            ),
        ]
    )


def _daily_bars(daily):
    """SVG geometry (viewBox 100 x 60) for the 30-day application bars."""
    peak = max((row['applications'] for row in daily), default=0) or 1
    slot = 100 / max(len(daily), 1)
    bars = []
    for index, row in enumerate(daily):
        height = round(row['applications'] * 52 / peak, 2)
        bars.append(
            {
                'x': round(index * slot + slot * 0.15, 2),
                'y': round(56 - height, 2),
                'width': round(slot * 0.7, 2),
                'height': height,
            }
        )
    return bars


def build_pdf(report):
    html = render_to_string(
        'campaigns/report.html',
        {
            **report,
            'overview': _overview_rows(report),
            'funnel': [
                {**row, 'label': STAGE_LABELS[row['stage']]} for row in report['health']['funnel']
            ],
            'bars': _daily_bars(report['daily']),
            'daily_peak': max((row['applications'] for row in report['daily']), default=0),
            'jobs': [
                {**job, 'status_label': JOB_STATUS.get(job['status'], job['status'])}
                for job in report['jobs']
            ],
        },
    )
    return render_html_pdf(html)
