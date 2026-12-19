"""Gom ba nhóm bài thành thứ tự đăng; tên hiển thị của các thẻ."""

from .hanh_trang_thi_truong import POSTS as _HANH_TRANG_THI_TRUONG
from .luong_chuyen_nganh import POSTS as _LUONG_CHUYEN_NGANH
from .tim_viec import POSTS as _TIM_VIEC

TAG_NAMES = {
    'cv': 'CV',
    'phong-van': 'Phỏng vấn',
    'thu-xin-viec': 'Thư xin việc',
    'luong-thuong': 'Lương thưởng',
    'dam-phan-luong': 'Đàm phán lương',
    'bao-hiem-phuc-loi': 'Bảo hiểm và phúc lợi',
    'ky-nang-mem': 'Kỹ năng mềm',
    'sinh-vien-moi-ra-truong': 'Sinh viên mới ra trường',
    'chuyen-nganh-cntt': 'Công nghệ thông tin',
    'marketing': 'Marketing',
    'ke-toan-tai-chinh': 'Kế toán tài chính',
    'kinh-doanh-ban-hang': 'Kinh doanh',
    'nhan-su': 'Nhân sự',
    'thiet-ke': 'Thiết kế',
    'xu-huong-tuyen-dung': 'Xu hướng tuyển dụng',
    'ai-trong-tuyen-dung': 'AI trong tuyển dụng',
    'lam-viec-tu-xa': 'Làm việc từ xa',
    'phat-trien-ban-than': 'Phát triển bản thân',
    'chuyen-viec': 'Chuyển việc',
    'an-toan-tim-viec': 'Tìm việc an toàn',
    'luat-lao-dong': 'Luật lao động',
}


def _spread(posts):
    """Hai bài liền nhau không cùng danh mục: luôn lấy danh mục còn nhiều bài nhất (khác bài trước)."""
    queues = {}
    for post in posts:
        queues.setdefault(post['category'], []).append(post)
    ordered, last = [], None
    while any(queues.values()):
        choices = [c for c, q in queues.items() if q and c != last] or [
            c for c, q in queues.items() if q
        ]
        last = max(choices, key=lambda c: len(queues[c]))
        ordered.append(queues[last].pop(0))
    return ordered


POSTS = _spread([*_TIM_VIEC, *_LUONG_CHUYEN_NGANH, *_HANH_TRANG_THI_TRUONG])
