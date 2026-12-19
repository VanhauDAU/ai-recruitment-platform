"""Hồ sơ công ty mô phỏng theo nhóm ngành: tên thương hiệu tự đặt, giới thiệu, văn hóa, phúc lợi.

Tên thương hiệu ghép từ âm tiết Latin tự đặt (kiểu Kirra, Novaris), không dùng tên
thương hiệu có thật; ``BLOCKED_BRANDS`` chặn các từ trùng thương hiệu lớn đã biết.
"""

from dataclasses import dataclass

BRAND_HEADS = (
    'Ta', 'Lu', 'No', 'Ve', 'Ki', 'Ma', 'So', 'Ri', 'Ze', 'Al', 'Ca', 'Mi', 'Da', 'Fe',
    'Ha', 'Ne', 'Pa', 'Ro', 'Sa', 'Te', 'Va', 'Xe', 'Bi', 'Co', 'Ela', 'Ori', 'Ava',
    'Ilo', 'Una', 'Evo', 'Kai', 'Lio', 'Mo', 'Ny', 'Qui', 'Sy', 'Tri', 'Vy', 'Wa', 'Zo',
)  # fmt: skip
BRAND_TAILS = (
    'ra', 'ven', 'lix', 'mora', 'nia', 'tos', 'vio', 'ron', 'lya', 'tek', 'nex', 'dia',
    'zen', 'vo', 'lis', 'ria', 'nova', 'rion', 'mira', 'thos', 'lan', 'vela', 'rix',
    'dora', 'quin', 'sella', 'vant', 'nora', 'lumo', 'teva', 'rova', 'sto', 'liva',
)  # fmt: skip
BLOCKED_BRANDS = frozenset(
    {
        'samsung', 'sony', 'tesla', 'nova', 'novaland', 'vinfast', 'viettel', 'mobifone',
        'momo', 'shopee', 'lazada', 'tiki', 'sendo', 'grab', 'zalo', 'vng', 'fpt', 'cmc',
        'teko', 'misa', 'kiotviet', 'haravan', 'sapo', 'vietjet', 'bamboo', 'masan',
        'vinamilk', 'acb', 'vib', 'tpbank', 'mbbank', 'bidv', 'canon', 'lotte', 'mega',
        'sabeco', 'habeco', 'pnj', 'hoaphat', 'vingroup', 'sungroup', 'thaco', 'sovico',
        'zara', 'mira', 'lumo', 'roma', 'tata', 'kia', 'mazda', 'dior', 'nivea',
        'nokia', 'oppo', 'vivo', 'xiaomi', 'tencent', 'baidu', 'alibaba', 'amazon',
    }
)  # fmt: skip


@dataclass(frozen=True)
class Sector:
    key: str
    legal_forms: tuple  # mẫu tên pháp lý, {brand} là thương hiệu
    industries: tuple  # tên Industry; phần tử đầu là lĩnh vực chính
    business: str  # cụm mô tả lĩnh vực kinh doanh
    products: tuple  # sản phẩm/dịch vụ tiêu biểu
    clients: tuple
    sizes: tuple
    markets: tuple
    customers: tuple
    recruiter_titles: tuple
    weight: int = 10


SECTORS = (
    Sector(
        key='software',
        legal_forms=(
            'Công ty Cổ phần Công nghệ {brand}',
            'Công ty TNHH Phần mềm {brand}',
            '{brand} Software JSC',
            'Công ty TNHH {brand} Technology Việt Nam',
        ),
        industries=('IT - Phần mềm', 'Internet / Online', 'Trí tuệ nhân tạo (AI)'),
        business='phát triển phần mềm và chuyển đổi số cho doanh nghiệp',
        products=(
            'nền tảng quản trị bán hàng đa kênh',
            'hệ thống ERP cho doanh nghiệp vừa và nhỏ',
            'giải pháp outsourcing phần mềm cho thị trường Nhật Bản và Singapore',
            'ứng dụng di động cho chuỗi bán lẻ',
            'nền tảng phân tích dữ liệu khách hàng',
            'hệ thống quản lý vận hành nhà máy (MES)',
        ),
        clients=(
            'các chuỗi bán lẻ',
            'ngân hàng và công ty tài chính',
            'doanh nghiệp sản xuất',
            'đối tác Nhật Bản',
        ),
        sizes=('25-99', '100-499', '100-499', '500-1000'),
        markets=('domestic', 'asia'),
        customers=('b2b',),
        recruiter_titles=(
            'Talent Acquisition Specialist',
            'HR Business Partner',
            'Tech Recruiter',
            'Trưởng phòng Nhân sự',
        ),
        weight=18,
    ),
    Sector(
        key='fintech',
        legal_forms=(
            'Công ty Cổ phần Tài chính Số {brand}',
            '{brand} Fintech JSC',
            'Công ty Cổ phần Thanh toán {brand}',
        ),
        industries=('Fintech', 'Tài chính', 'Ngân hàng'),
        business='công nghệ tài chính, thanh toán điện tử và cho vay tiêu dùng',
        products=(
            'ví điện tử',
            'cổng thanh toán cho doanh nghiệp',
            'ứng dụng quản lý chi tiêu cá nhân',
            'nền tảng tích lũy và đầu tư',
        ),
        clients=('người dùng cá nhân', 'hộ kinh doanh', 'các sàn thương mại điện tử'),
        sizes=('100-499', '500-1000'),
        markets=('domestic',),
        customers=('b2c', 'b2b'),
        recruiter_titles=('Chuyên viên Tuyển dụng', 'Talent Acquisition Lead', 'HR Manager'),
        weight=7,
    ),
    Sector(
        key='commerce',
        legal_forms=(
            'Công ty Cổ phần Thương mại Điện tử {brand}',
            '{brand} Commerce',
            'Công ty TNHH Thương mại {brand} Việt Nam',
        ),
        industries=('Thương mại điện tử', 'Bán lẻ - Hàng tiêu dùng - FMCG', 'Internet / Online'),
        business='thương mại điện tử và bán lẻ đa kênh',
        products=(
            'sàn thương mại điện tử ngách cho mẹ và bé',
            'chuỗi cửa hàng tiện lợi',
            'thương hiệu mỹ phẩm thuần chay',
            'nền tảng bán đồ gia dụng trực tuyến',
        ),
        clients=('khách hàng trẻ tại thành thị', 'hơn 3.000 nhà bán hàng', 'gia đình trẻ'),
        sizes=('100-499', '500-1000', '1000+'),
        markets=('domestic',),
        customers=('b2c',),
        recruiter_titles=('Chuyên viên Tuyển dụng', 'HR Generalist', 'Trưởng nhóm Tuyển dụng'),
        weight=10,
    ),
    Sector(
        key='logistics',
        legal_forms=(
            'Công ty Cổ phần Logistics {brand}',
            'Công ty TNHH Giao nhận Vận tải {brand}',
            '{brand} Express',
        ),
        industries=('Logistics - Vận tải', 'Xuất nhập khẩu'),
        business='giao nhận, kho bãi và vận tải nội địa, quốc tế',
        products=(
            'dịch vụ giao hàng chặng cuối',
            'kho fulfillment cho nhà bán hàng online',
            'vận tải container đường bộ',
            'dịch vụ khai báo hải quan',
        ),
        clients=(
            'doanh nghiệp xuất nhập khẩu',
            'các sàn thương mại điện tử',
            'nhà máy trong khu công nghiệp',
        ),
        sizes=('100-499', '500-1000', '1000+'),
        markets=('domestic', 'asia'),
        customers=('b2b',),
        recruiter_titles=(
            'Chuyên viên Nhân sự',
            'Trưởng phòng Hành chính – Nhân sự',
            'Chuyên viên Tuyển dụng',
        ),
        weight=8,
    ),
    Sector(
        key='manufacturing',
        legal_forms=(
            'Công ty TNHH Sản xuất {brand} Việt Nam',
            'Công ty Cổ phần Công nghiệp {brand}',
            'Công ty TNHH {brand} Electronics Việt Nam',
        ),
        industries=('Sản xuất', 'Điện tử / Điện lạnh', 'Cơ khí', 'Tự động hóa'),
        business='sản xuất linh kiện và thiết bị công nghiệp',
        products=(
            'linh kiện điện tử cho ô tô',
            'thiết bị điện gia dụng',
            'khuôn mẫu cơ khí chính xác',
            'bao bì nhựa kỹ thuật',
        ),
        clients=(
            'đối tác Hàn Quốc và Nhật Bản',
            'các hãng điện tử lớn',
            'nhà máy lắp ráp trong nước',
        ),
        sizes=('500-1000', '1000+', '3000+'),
        markets=('domestic', 'asia', 'europe'),
        customers=('b2b',),
        recruiter_titles=('Chuyên viên Tuyển dụng', 'HR Supervisor', 'Trưởng phòng Nhân sự'),
        weight=8,
    ),
    Sector(
        key='education',
        legal_forms=(
            'Hệ thống Giáo dục {brand}',
            'Công ty Cổ phần Giáo dục {brand}',
            'Học viện Kỹ năng {brand}',
        ),
        industries=('Giáo dục / Đào tạo',),
        business='giáo dục và đào tạo kỹ năng',
        products=(
            'chương trình tiếng Anh cho trẻ em',
            'khóa học lập trình cho học sinh',
            'nền tảng luyện thi trực tuyến',
            'chương trình đào tạo kỹ năng cho doanh nghiệp',
        ),
        clients=('học sinh từ 6 đến 18 tuổi', 'người đi làm', 'phụ huynh tại các thành phố lớn'),
        sizes=('25-99', '100-499', '500-1000'),
        markets=('domestic',),
        customers=('b2c',),
        recruiter_titles=('Chuyên viên Tuyển dụng', 'Trưởng phòng Nhân sự', 'Academic Recruiter'),
        weight=6,
    ),
    Sector(
        key='hospitality',
        legal_forms=(
            'Công ty Cổ phần Du lịch và Khách sạn {brand}',
            '{brand} Hospitality Group',
            'Công ty TNHH Ẩm thực {brand}',
        ),
        industries=('Nhà hàng / Khách sạn', 'Du lịch', 'Thực phẩm / Đồ uống'),
        business='khách sạn, nhà hàng và dịch vụ du lịch',
        products=(
            'chuỗi khách sạn 4 sao',
            'chuỗi nhà hàng ẩm thực Việt',
            'chuỗi cà phê specialty',
            'dịch vụ tour trải nghiệm',
        ),
        clients=('khách du lịch trong nước và quốc tế', 'khách doanh nghiệp', 'giới trẻ thành thị'),
        sizes=('100-499', '500-1000'),
        markets=('domestic',),
        customers=('b2c',),
        recruiter_titles=('Chuyên viên Nhân sự', 'HR Manager', 'Trưởng bộ phận Tuyển dụng'),
        weight=6,
    ),
    Sector(
        key='realestate',
        legal_forms=(
            'Công ty Cổ phần Địa ốc {brand}',
            'Công ty Cổ phần Xây dựng và Nội thất {brand}',
            'Công ty Cổ phần Đầu tư {brand} Land',
        ),
        industries=('Bất động sản', 'Xây dựng', 'Nội thất / Đồ gỗ', 'Thiết kế / Kiến trúc'),
        business='phát triển dự án, xây dựng và thiết kế nội thất',
        products=(
            'dự án căn hộ tầm trung',
            'thi công nội thất văn phòng',
            'dịch vụ môi giới và quản lý tòa nhà',
            'thiết kế kiến trúc nhà phố',
        ),
        clients=('gia đình trẻ', 'doanh nghiệp thuê văn phòng', 'chủ đầu tư dự án'),
        sizes=('100-499', '500-1000'),
        markets=('domestic',),
        customers=('b2c', 'b2b'),
        recruiter_titles=('Chuyên viên Tuyển dụng', 'Trưởng phòng Hành chính – Nhân sự'),
        weight=6,
    ),
    Sector(
        key='marketing',
        legal_forms=(
            'Công ty TNHH Truyền thông {brand}',
            '{brand} Media Agency',
            'Công ty Cổ phần Quảng cáo {brand}',
            '{brand} Creative Studio',
        ),
        industries=(
            'Marketing / Truyền thông / Quảng cáo',
            'Agency (Marketing/Advertising)',
            'Agency (Design/Development)',
        ),
        business='truyền thông, quảng cáo số và sản xuất nội dung',
        products=(
            'chiến dịch performance marketing',
            'sản xuất video thương hiệu',
            'quản lý fanpage và KOL',
            'thiết kế nhận diện thương hiệu',
        ),
        clients=('các thương hiệu FMCG', 'startup công nghệ', 'chuỗi bán lẻ'),
        sizes=('25-99', '100-499'),
        markets=('domestic', 'asia'),
        customers=('b2b',),
        recruiter_titles=('HR Executive', 'Office Manager', 'Talent Acquisition'),
        weight=7,
    ),
    Sector(
        key='healthcare',
        legal_forms=(
            'Công ty Cổ phần Dược phẩm {brand}',
            'Hệ thống Phòng khám {brand}',
            'Công ty TNHH Thiết bị Y tế {brand}',
        ),
        industries=('Dược phẩm / Y tế / Công nghệ sinh học',),
        business='dược phẩm, thiết bị y tế và chăm sóc sức khỏe',
        products=(
            'chuỗi nhà thuốc',
            'hệ thống phòng khám đa khoa',
            'thực phẩm chức năng',
            'thiết bị chẩn đoán hình ảnh',
        ),
        clients=('bệnh viện và phòng khám', 'người tiêu dùng', 'nhà thuốc trên toàn quốc'),
        sizes=('100-499', '500-1000', '1000+'),
        markets=('domestic',),
        customers=('b2b', 'b2c'),
        recruiter_titles=('Chuyên viên Tuyển dụng', 'HR Manager'),
        weight=5,
    ),
    Sector(
        key='consulting',
        legal_forms=(
            'Công ty TNHH Kiểm toán và Tư vấn {brand}',
            'Công ty TNHH Tư vấn Doanh nghiệp {brand}',
            'Công ty Luật TNHH {brand}',
            '{brand} HR Solutions',
        ),
        industries=('Tư vấn', 'Kế toán / Kiểm toán', 'Luật', 'Nhân sự'),
        business='kiểm toán, tư vấn thuế, pháp lý và nhân sự',
        products=(
            'dịch vụ kiểm toán báo cáo tài chính',
            'tư vấn thuế cho doanh nghiệp FDI',
            'dịch vụ tính lương và BHXH',
            'tư vấn pháp lý đầu tư',
        ),
        clients=('doanh nghiệp FDI', 'doanh nghiệp vừa và nhỏ', 'startup'),
        sizes=('25-99', '100-499'),
        markets=('domestic', 'asia', 'europe'),
        customers=('b2b',),
        recruiter_titles=('HR Executive', 'Chuyên viên Nhân sự', 'Talent Acquisition'),
        weight=6,
    ),
)

SECTOR_BY_KEY = {sector.key: sector for sector in SECTORS}

OFFICE_STREETS = {
    'Hà Nội': (
        'Duy Tân, phường Cầu Giấy', 'Trần Duy Hưng, phường Trung Hòa', 'Phạm Hùng, phường Từ Liêm',
        'Láng Hạ, phường Láng', 'Hoàng Quốc Việt, phường Nghĩa Đô', 'Lê Văn Lương, phường Thanh Xuân',
        'Tố Hữu, phường Đại Mỗ', 'Nguyễn Chí Thanh, phường Láng',
    ),
    'Hồ Chí Minh': (
        'Nguyễn Thị Minh Khai, phường Xuân Hòa', 'Cộng Hòa, phường Tân Bình', 'Điện Biên Phủ, phường Gia Định',
        'Nguyễn Văn Linh, phường Tân Mỹ', 'Lê Duẩn, phường Sài Gòn', 'Phan Xích Long, phường Cầu Kiệu',
        'Võ Văn Tần, phường Xuân Hòa', 'Trường Sơn, phường Tân Sơn Hòa',
    ),
    'Đà Nẵng': ('Nguyễn Văn Linh, phường Thanh Khê', 'Bạch Đằng, phường Hải Châu', 'Võ Nguyên Giáp, phường Sơn Trà'),
}  # fmt: skip
BUILDINGS = (
    'tòa nhà {name} Tower',
    'tòa {name} Building',
    '{name} Center',
    'tòa văn phòng {name} Plaza',
)
BUILDING_NAMES = (
    'Sky',
    'Golden',
    'Pacific',
    'Lotus',
    'Diamond',
    'Green',
    'Sunrise',
    'Capital',
    'Central',
    'Riverside',
)

CULTURE_LINES = (
    'Chúng tôi tin rằng sản phẩm tốt đến từ những con người được tin tưởng và trao quyền.',
    'Mọi ý kiến đều được lắng nghe: từ thực tập sinh đến ban giám đốc đều ngồi chung một không gian mở.',
    'Mỗi quý, công ty dành một ngày để cả đội cùng học một kỹ năng mới hoặc làm hoạt động thiện nguyện.',
    'Chúng tôi đo hiệu quả bằng kết quả công việc, không đo bằng số giờ ngồi ở văn phòng.',
    'Văn hóa phản hồi thẳng thắn, tôn trọng: 1:1 với quản lý trực tiếp hai tuần một lần.',
    'Đội ngũ trẻ, tuổi trung bình 28, nhiều câu lạc bộ thể thao và sở thích sau giờ làm.',
    'Minh bạch về lộ trình thăng tiến: khung năng lực và mức lương từng cấp được công bố nội bộ.',
)
BENEFIT_LINES = (
    'Lương tháng 13 và thưởng hiệu quả kinh doanh theo năm.',
    'Bảo hiểm sức khỏe cao cấp cho nhân viên, mở rộng cho người thân sau một năm gắn bó.',
    'Khám sức khỏe định kỳ hằng năm tại bệnh viện quốc tế.',
    '12 ngày phép năm, cộng thêm một ngày phép sinh nhật.',
    'Ngân sách học tập 5–10 triệu đồng/năm cho khóa học, chứng chỉ chuyên môn.',
    'Du lịch công ty hằng năm, team building theo quý.',
    'Làm việc hybrid tối đa hai ngày mỗi tuần với vị trí phù hợp.',
    'Phụ cấp ăn trưa, gửi xe và điện thoại.',
    'Xét tăng lương hai lần mỗi năm theo kết quả đánh giá.',
    'Văn phòng có pantry đồ ăn nhẹ, cà phê miễn phí cả ngày.',
)
HEADLINE_PATTERNS = (
    '{brand} — {product_cap}',
    '{brand}: đồng hành cùng {client}',
    '{brand} | {business_cap}',
)
DESCRIPTION_OPENERS = (
    '<p><strong>{name}</strong> được thành lập năm {year}, hoạt động trong lĩnh vực {business}. '
    'Sản phẩm chủ lực của công ty là {product}, phục vụ {client}.</p>',
    '<p>Ra đời từ năm {year}, <strong>{name}</strong> tập trung vào {business}. Hiện công ty cung cấp '
    '{product} cho {client} và tiếp tục mở rộng thị trường.</p>',
    '<p><strong>{name}</strong> là doanh nghiệp {business}, thành lập năm {year}. Đội ngũ đang vận hành '
    '{product} với khách hàng chính là {client}.</p>',
)
DESCRIPTION_MIDDLES = (
    '<p>Sau {age} năm phát triển, công ty có văn phòng tại {city}{extra_city} và đội ngũ {staff} nhân sự. '
    'Năm {next_year}, {brand} đặt mục tiêu tăng trưởng doanh thu {growth}% và tuyển thêm nhân sự cho các '
    'mảng sản phẩm, kinh doanh và vận hành.</p>',
    '<p>{brand} hiện có {staff} nhân sự làm việc tại {city}{extra_city}. Công ty đã phục vụ hơn '
    '{customers} khách hàng và liên tục đầu tư vào công nghệ, quy trình để nâng chất lượng dịch vụ.</p>',
)
DESCRIPTION_CLOSERS = (
    '<p>Chúng tôi tìm kiếm những đồng đội chủ động, ham học hỏi và muốn tạo ra giá trị thật cho khách hàng.</p>',
    '<p>Nếu bạn muốn phát triển trong một môi trường năng động, được giao việc thật và có người dẫn dắt, '
    '{brand} luôn chào đón bạn.</p>',
    '<p>{brand} cam kết môi trường làm việc công bằng, minh bạch và nhiều cơ hội học hỏi cho mọi thành viên.</p>',
)
STAFF_BY_SIZE = {
    '25-99': (40, 95),
    '100-499': (120, 480),
    '500-1000': (520, 980),
    '1000+': (1100, 2800),
    '3000+': (3100, 4800),
}
CUSTOMER_COUNTS = ('500', '1.200', '2.000', '5.000', '10.000')


GENERIC_TAILS = frozenset(
    {'Nam', 'JSC', 'Group', 'Agency', 'Studio', 'Commerce', 'Software', 'Fintech', 'Solutions',
     'Hospitality', 'Express', 'Technology', 'Land', 'Electronics', 'Creative', 'Media', 'HR'}
)  # fmt: skip


def short_brand(company_name, trade_name=''):
    """Tên gọi ngắn của công ty: tên thương mại, hoặc từ riêng cuối cùng trong tên pháp lý."""
    if trade_name:
        return trade_name
    words = [w for w in company_name.replace('Việt Nam', '').split() if w[:1].isupper()]
    for word in reversed(words):
        if word not in GENERIC_TAILS and word.isalpha() and len(word) >= 4:
            return word
    return company_name


def brand_name(rnd, taken):
    """Thương hiệu tự đặt 2 âm tiết, không trùng ``taken`` (chữ thường) hay thương hiệu đã biết."""
    for _ in range(200):
        brand = (rnd.choice(BRAND_HEADS) + rnd.choice(BRAND_TAILS)).capitalize()
        key = brand.lower()
        if len(brand) < 5 or key in taken or key in BLOCKED_BRANDS:
            continue
        if any(blocked in key for blocked in BLOCKED_BRANDS if len(blocked) >= 4):
            continue
        return brand
    raise RuntimeError('Hết tổ hợp tên thương hiệu.')


def pick_sector(rnd):
    total = sum(sector.weight for sector in SECTORS)
    pick = rnd.uniform(0, total)
    for sector in SECTORS:
        pick -= sector.weight
        if pick <= 0:
            return sector
    return SECTORS[0]


def office_address(rnd, city):
    streets = OFFICE_STREETS.get(city) or OFFICE_STREETS['Hồ Chí Minh']
    building = rnd.choice(BUILDINGS).format(name=rnd.choice(BUILDING_NAMES))
    city_label = 'TP. Hồ Chí Minh' if city == 'Hồ Chí Minh' else city
    return f'Tầng {rnd.randint(3, 18)}, {building}, số {rnd.randint(8, 268)} {rnd.choice(streets)}, {city_label}'


def company_profile(rnd, sector, brand, *, city, this_year):
    """Các trường hồ sơ công ty (chưa gồm logo/ảnh bìa) cho một thương hiệu mới."""
    name = rnd.choice(sector.legal_forms).format(brand=brand)
    year = rnd.randint(this_year - 18, this_year - 2)
    size = rnd.choice(sector.sizes)
    staff = rnd.randint(*STAFF_BY_SIZE.get(size, (60, 300)))
    product = rnd.choice(sector.products)
    client = rnd.choice(sector.clients)
    other_cities = [c for c in ('Hà Nội', 'Hồ Chí Minh', 'Đà Nẵng') if c != city]
    extra_city = f' và {rnd.choice(other_cities)}' if rnd.random() < 0.45 else ''
    values = {
        'name': name,
        'brand': brand,
        'year': year,
        'age': this_year - year,
        'business': sector.business,
        'product': product,
        'client': client,
        'city': 'TP. Hồ Chí Minh' if city == 'Hồ Chí Minh' else city,
        'extra_city': extra_city,
        'staff': staff,
        'next_year': this_year + 1 if rnd.random() < 0.5 else this_year,
        'growth': rnd.choice((20, 25, 30, 35, 40)),
        'customers': rnd.choice(CUSTOMER_COUNTS),
    }
    description = ''.join(
        part.format(**values)
        for part in (
            rnd.choice(DESCRIPTION_OPENERS),
            rnd.choice(DESCRIPTION_MIDDLES),
            rnd.choice(DESCRIPTION_CLOSERS),
        )
    )
    headline = rnd.choice(HEADLINE_PATTERNS).format(
        brand=brand,
        product_cap=product[0].upper() + product[1:],
        client=client,
        business_cap=sector.business[0].upper() + sector.business[1:],
    )[:160]
    culture = ' '.join(rnd.sample(CULTURE_LINES, 3))
    benefits = '\n'.join(f'- {line}' for line in rnd.sample(BENEFIT_LINES, 5))
    return {
        'company_name': name,
        'trade_name': brand,
        'company_size': size,
        'founded_year': year,
        'description': description,
        'headline': headline,
        'culture': culture,
        'employee_benefits': benefits,
        'address': office_address(rnd, city),
        'markets': list(sector.markets),
        'target_customers': list(sector.customers),
    }
