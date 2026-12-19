"""Sinh danh tính người Việt trông tự nhiên: họ tên theo tần suất, ngày sinh, email, SĐT.

Thuần Python (không ORM) để test nhanh và dùng chung cho ứng viên lẫn nhà tuyển dụng.
"""

import unicodedata
from dataclasses import dataclass
from datetime import date

# Tỷ lệ gần đúng theo các khảo sát họ phổ biến ở Việt Nam.
SURNAMES = (
    ('Nguyễn', 380),
    ('Trần', 110),
    ('Lê', 95),
    ('Phạm', 70),
    ('Hoàng', 35),
    ('Huỳnh', 25),
    ('Phan', 45),
    ('Vũ', 30),
    ('Võ', 25),
    ('Đặng', 21),
    ('Bùi', 20),
    ('Đỗ', 14),
    ('Hồ', 13),
    ('Ngô', 13),
    ('Dương', 10),
    ('Lý', 5),
    ('Đinh', 6),
    ('Trương', 6),
    ('Lâm', 4),
    ('Mai', 4),
    ('Tạ', 2),
    ('Cao', 3),
    ('Hà', 3),
    ('Tô', 2),
    ('Lương', 2),
    ('Châu', 2),
    ('Kiều', 1),
    ('Quách', 1),
)

MALE_MIDDLE = (
    'Văn',
    'Đức',
    'Minh',
    'Quang',
    'Hoàng',
    'Thanh',
    'Gia',
    'Tuấn',
    'Hữu',
    'Công',
    'Anh',
    'Trung',
    'Xuân',
    'Đình',
    'Ngọc',
    'Bảo',
    'Nhật',
    'Hải',
    'Thành',
    'Quốc',
)
FEMALE_MIDDLE = (
    'Thị',
    'Ngọc',
    'Thu',
    'Thanh',
    'Minh',
    'Phương',
    'Hải',
    'Bảo',
    'Khánh',
    'Mai',
    'Thùy',
    'Hồng',
    'Quỳnh',
    'Diệu',
    'Kim',
    'Hoài',
    'Bích',
    'Tường',
    'Gia',
    'Ánh',
)
MALE_GIVEN = (
    'Anh',
    'Bảo',
    'Bình',
    'Cường',
    'Dũng',
    'Duy',
    'Đạt',
    'Đức',
    'Hải',
    'Hiếu',
    'Hoàng',
    'Huy',
    'Hùng',
    'Khang',
    'Khánh',
    'Khoa',
    'Kiên',
    'Lâm',
    'Long',
    'Lộc',
    'Luân',
    'Minh',
    'Nam',
    'Nghĩa',
    'Nhân',
    'Phát',
    'Phong',
    'Phúc',
    'Quân',
    'Quang',
    'Sơn',
    'Tài',
    'Tâm',
    'Thắng',
    'Thành',
    'Thịnh',
    'Tiến',
    'Toàn',
    'Trí',
    'Trung',
    'Tuấn',
    'Tùng',
    'Việt',
    'Vinh',
    'Vũ',
    'Hưng',
    'Hậu',
    'Tín',
    'Khôi',
    'An',
)
FEMALE_GIVEN = (
    'An',
    'Anh',
    'Châu',
    'Chi',
    'Diệp',
    'Dung',
    'Duyên',
    'Giang',
    'Hà',
    'Hân',
    'Hạnh',
    'Hằng',
    'Hiền',
    'Hoa',
    'Hương',
    'Huyền',
    'Lan',
    'Linh',
    'Loan',
    'Ly',
    'Mai',
    'My',
    'Nga',
    'Ngân',
    'Ngọc',
    'Nhi',
    'Nhung',
    'Oanh',
    'Phương',
    'Quyên',
    'Quỳnh',
    'Tâm',
    'Thảo',
    'Thơ',
    'Thủy',
    'Thư',
    'Trang',
    'Trâm',
    'Tú',
    'Uyên',
    'Vân',
    'Vy',
    'Xuân',
    'Yến',
    'Hậu',
    'Nhàn',
    'Ngân',
    'Khuê',
    'Hạ',
    'Thoa',
)

# Đầu số di động đang dùng; số chỉ lưu nội bộ (hồ sơ ứng tuyển, xác thực NTD), không công khai.
MOBILE_PREFIXES = (
    '032',
    '033',
    '034',
    '035',
    '036',
    '037',
    '038',
    '039',
    '070',
    '076',
    '077',
    '078',
    '079',
    '081',
    '082',
    '083',
    '084',
    '085',
    '086',
    '088',
    '089',
    '090',
    '091',
    '093',
    '094',
    '096',
    '097',
    '098',
)

UNIVERSITIES = (
    ('Đại học Bách khoa Hà Nội', 'Hà Nội'),
    ('Đại học Kinh tế Quốc dân', 'Hà Nội'),
    ('Học viện Công nghệ Bưu chính Viễn thông', 'Hà Nội'),
    ('Đại học Công nghệ – ĐHQG Hà Nội', 'Hà Nội'),
    ('Đại học Ngoại thương', 'Hà Nội'),
    ('Học viện Tài chính', 'Hà Nội'),
    ('Học viện Ngân hàng', 'Hà Nội'),
    ('Đại học Thương mại', 'Hà Nội'),
    ('Đại học Hà Nội', 'Hà Nội'),
    ('Đại học FPT', 'Hà Nội'),
    ('Đại học Xây dựng Hà Nội', 'Hà Nội'),
    ('Đại học Bách khoa – ĐHQG TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Kinh tế TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Khoa học Tự nhiên – ĐHQG TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Công nghệ Thông tin – ĐHQG TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Tôn Đức Thắng', 'Hồ Chí Minh'),
    ('Đại học Sư phạm Kỹ thuật TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Ngân hàng TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Tài chính – Marketing', 'Hồ Chí Minh'),
    ('Đại học Văn Lang', 'Hồ Chí Minh'),
    ('Đại học Công nghiệp TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Mở TP.HCM', 'Hồ Chí Minh'),
    ('Đại học Bách khoa – Đại học Đà Nẵng', 'Đà Nẵng'),
    ('Đại học Kinh tế – Đại học Đà Nẵng', 'Đà Nẵng'),
    ('Đại học Duy Tân', 'Đà Nẵng'),
    ('Đại học Đông Á', 'Đà Nẵng'),
    ('Đại học Cần Thơ', 'Cần Thơ'),
    ('Đại học Hàng hải Việt Nam', 'Hải Phòng'),
    ('Đại học Vinh', 'Nghệ An'),
    ('Đại học Huế', 'Huế'),
)

DEGREES_BY_FIELD = {
    'it': ('Kỹ sư Công nghệ Thông tin', 'Cử nhân Khoa học Máy tính', 'Kỹ sư Kỹ thuật Phần mềm'),
    'business': ('Cử nhân Quản trị Kinh doanh', 'Cử nhân Kinh doanh Quốc tế', 'Cử nhân Marketing'),
    'finance': ('Cử nhân Tài chính – Ngân hàng', 'Cử nhân Kế toán', 'Cử nhân Kiểm toán'),
    'engineering': ('Kỹ sư Cơ khí', 'Kỹ sư Điện – Điện tử', 'Kỹ sư Xây dựng'),
    'language': ('Cử nhân Ngôn ngữ Anh', 'Cử nhân Ngôn ngữ Nhật', 'Cử nhân Ngôn ngữ Trung Quốc'),
    'design': (
        'Cử nhân Thiết kế Đồ họa',
        'Cử nhân Thiết kế Nội thất',
        'Cử nhân Truyền thông Đa phương tiện',
    ),
    'service': (
        'Cử nhân Quản trị Khách sạn',
        'Cử nhân Quản trị Dịch vụ Du lịch và Lữ hành',
        'Cử nhân Quản trị Nhân lực',
    ),
}

CITIES = (
    ('Hà Nội', 38),
    ('Hồ Chí Minh', 40),
    ('Đà Nẵng', 8),
    ('Hải Phòng', 4),
    ('Cần Thơ', 3),
    ('Bắc Ninh', 3),
    ('Huế', 2),
    ('Nghệ An', 2),
)


@dataclass(frozen=True)
class Person:
    full_name: str
    surname: str
    given_name: str
    gender: str  # male | female
    birth_date: date
    email_handle: str
    phone: str
    city: str

    @property
    def short_name(self):
        """Cách gọi trong chat: tên + chữ cuối của tên đệm khi trùng tên phổ biến."""
        return self.given_name


def gender_of_given(given, fallback):
    """Giới tính suy từ tên gọi khi tên chỉ dùng cho một giới (Kiệt, Hằng); không chắc thì ``fallback``."""
    male, female = given in MALE_GIVEN, given in FEMALE_GIVEN
    if male and not female:
        return 'male'
    if female and not male:
        return 'female'
    return fallback


def strip_accents(text):
    text = text.replace('đ', 'd').replace('Đ', 'D')
    normalized = unicodedata.normalize('NFD', text)
    return ''.join(ch for ch in normalized if unicodedata.category(ch) != 'Mn')


def weighted(rnd, pairs):
    total = sum(weight for _value, weight in pairs)
    pick = rnd.uniform(0, total)
    for value, weight in pairs:
        pick -= weight
        if pick <= 0:
            return value
    return pairs[-1][0]


def _handle(rnd, surname, middle, given, birth_year):
    s, m, g = (strip_accents(part).lower() for part in (surname, middle, given))
    year = str(birth_year)
    patterns = (
        f'{g}.{s}{year[-2:]}',
        f'{s}{m}{g}',
        f'{g}{s[0]}{m[0]}{year[-2:]}',
        f'{s}.{g}{rnd.randint(1, 99)}',
        f'{g}{m}{year}',
        f'{m}{g}.{s}',
        f'{g}.{m}{g}',
        f'{s}{g}{year[-2:]}',
    )
    return rnd.choice(patterns)


def make_person(rnd, *, gender=None, age_range=(21, 35), today=None):
    """Một người Việt ngẫu nhiên nhưng hợp lý (tên đệm/tên theo giới tính, tuổi đi làm)."""
    today = today or date.today()
    gender = gender or rnd.choice(('male', 'female'))
    surname = weighted(rnd, SURNAMES)
    if gender == 'male':
        middle, given = rnd.choice(MALE_MIDDLE), rnd.choice(MALE_GIVEN)
    else:
        middle, given = rnd.choice(FEMALE_MIDDLE), rnd.choice(FEMALE_GIVEN)
    if middle == given:
        middle = 'Văn' if gender == 'male' else 'Thị'
    # Thỉnh thoảng có tên đệm kép (Nguyễn Thị Thu Hà, Trần Lê Minh Khôi).
    if rnd.random() < 0.12:
        extra = rnd.choice(MALE_MIDDLE if gender == 'male' else FEMALE_MIDDLE)
        if extra not in (middle, given):
            middle = f'{middle} {extra}'
    age = rnd.randint(*age_range)
    birth_date = date(today.year - age, rnd.randint(1, 12), rnd.randint(1, 28))
    handle = _handle(rnd, surname, middle.split()[-1], given, birth_date.year)
    phone = rnd.choice(MOBILE_PREFIXES) + ''.join(str(rnd.randint(0, 9)) for _ in range(7))
    return Person(
        full_name=f'{surname} {middle} {given}',
        surname=surname,
        given_name=given,
        gender=gender,
        birth_date=birth_date,
        email_handle=handle,
        phone=phone,
        city=weighted(rnd, CITIES),
    )


def pick_university(rnd, city):
    local = [name for name, place in UNIVERSITIES if place == city]
    pool = local if local and rnd.random() < 0.75 else [name for name, _ in UNIVERSITIES]
    return rnd.choice(pool)
