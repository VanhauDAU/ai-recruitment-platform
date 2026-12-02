"""Phiên đăng nhập toàn hệ thống cho trang Phiên & thiết bị (superuser)."""

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from ..models import AuthSession

SESSION_ORDERING_FIELDS = {'last_seen_at', 'created_at', 'expires_at', 'ip_address'}


def admin_sessions_queryset(
    *,
    portal=None,
    q=None,
    ip=None,
    country=None,
    auth_method=None,
    idle_minutes=None,
    ordering=None,
):
    queryset = AuthSession.objects.filter(AuthSession.live_q()).select_related('user')
    if portal:
        queryset = queryset.filter(portal=portal)
    if q:
        queryset = queryset.filter(
            Q(user__email__icontains=q) | Q(user__public_id=q.replace(' ', ''))
        )
    if ip:
        queryset = queryset.filter(ip_address=ip)
    if country:
        queryset = queryset.filter(country=country.upper())
    if auth_method:
        queryset = queryset.filter(auth_method=auth_method)
    if idle_minutes:
        queryset = queryset.filter(
            last_seen_at__lt=timezone.now() - timedelta(minutes=idle_minutes)
        )
    field = (ordering or '').lstrip('-')
    return queryset.order_by(
        ordering if field in SESSION_ORDERING_FIELDS else '-last_seen_at', '-id'
    )


def admin_session_summary():
    rows = (
        AuthSession.objects.filter(AuthSession.live_q())
        .values('portal')
        .annotate(count=Count('id'), users=Count('user', distinct=True))
    )
    summary = {portal: {'count': 0, 'users': 0} for portal in ('candidate', 'employer', 'admin')}
    for row in rows:
        summary[row['portal']] = {'count': row['count'], 'users': row['users']}
    summary['total'] = sum(item['count'] for key, item in summary.items() if key != 'total')
    return summary
