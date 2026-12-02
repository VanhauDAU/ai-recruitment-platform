"""Chuỗi băm của nhật ký quản trị (ADR-0037).

Mỗi dòng mang ``prev_hash`` (băm của dòng ngay trước) và ``row_hash`` (băm nội
dung của chính nó cộng ``prev_hash``). Ai sửa hay xóa một dòng ở giữa bằng SQL
thì từ dòng đó trở đi chuỗi không còn khớp, ``verify_audit_chain`` chỉ ra được.
Không chống được người xóa luôn phần đuôi chuỗi; mục tiêu là phát hiện sửa lén.
"""

import hashlib
import json
from ipaddress import ip_address


def _normalized_ip(value):
    if not value:
        return ''
    try:
        return ip_address(value).compressed
    except ValueError:
        return str(value)


def audit_row_hash(
    *,
    public_id,
    created_at,
    source,
    actor_identifier,
    action,
    target_type,
    target_public_id,
    payload,
    ip,
    user_agent,
    session_id,
    prev_hash,
):
    canonical = json.dumps(
        [
            public_id,
            created_at.isoformat(),
            source,
            actor_identifier,
            action,
            target_type,
            target_public_id,
            payload,
            _normalized_ip(ip),
            user_agent,
            str(session_id) if session_id else '',
            prev_hash,
        ],
        sort_keys=True,
        ensure_ascii=False,
        separators=(',', ':'),
        default=str,
    )
    return hashlib.sha256(canonical.encode()).hexdigest()
