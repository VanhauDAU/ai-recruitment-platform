"""Định nghĩa thuần của tích hợp Google (ADR-0047), không phụ thuộc ORM."""

GOOGLE_MEET_SCOPE = 'https://www.googleapis.com/auth/meetings.space.created'
# Chỉ xin quyền tạo phòng Meet; openid + email để biết tài khoản Google nào đã kết nối.
GOOGLE_CONNECT_SCOPES = ('openid', 'email', GOOGLE_MEET_SCOPE)
