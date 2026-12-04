from django.conf import settings
from django.contrib.postgres.indexes import GinIndex
from django.db import models
from django.utils.text import slugify
from django.utils.translation import gettext_lazy

from common.db.public_id import generate_public_id
from common.db.readable_code import new_unique_code
from common.db.search import fold_accents
from common.db.slugs import unique_slug

from ..domain.company_code import COMPANY_CODE_LENGTH, COMPANY_CODE_REGEX, random_company_code

# Path segments owned by static routes under /cong-ty/; a company slug equal to
# one of them would be unreachable at /cong-ty/<slug>.
RESERVED_COMPANY_SLUGS = frozenset({'tim-kiem'})


class Industry(models.Model):
    """Lĩnh vực hoạt động (Fintech, Bán lẻ, Giáo dục...). Một công ty có thể
    thuộc nhiều lĩnh vực cùng lúc — xem `Company.industries`."""

    name = models.CharField(max_length=255, unique=True)
    slug = models.SlugField(max_length=255, unique=True, blank=True)
    # Lĩnh vực bị ẩn không còn hiện trong ô chọn; công ty đã chọn vẫn giữ.
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = 'industries'
        ordering = ['name']

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(Industry, self.name, exclude_pk=self.pk)
        super().save(*args, **kwargs)


class Company(models.Model):
    """Pháp nhân tuyển dụng — tách khỏi tài khoản nhà tuyển dụng để nhiều HR
    dùng chung một hồ sơ công ty. Xem docs/01-phan-tich/dac-ta-nha-tuyen-dung.md.
    """

    class BusinessType(models.TextChoices):
        ENTERPRISE = 'enterprise', gettext_lazy('Doanh nghiệp')
        HOUSEHOLD = 'household', gettext_lazy('Hộ kinh doanh')

    class Size(models.TextChoices):
        S1_9 = '1-9', gettext_lazy('1 - 9 nhân viên')
        S10_24 = '10-24', gettext_lazy('10 - 24 nhân viên')
        S25_99 = '25-99', gettext_lazy('25 - 99 nhân viên')
        S100_499 = '100-499', gettext_lazy('100 - 499 nhân viên')
        S500_1000 = '500-1000', gettext_lazy('500 - 1000 nhân viên')
        S1000_PLUS = '1000+', gettext_lazy('1000+ nhân viên')
        S3000_PLUS = '3000+', gettext_lazy('3000+ nhân viên')
        S5000_PLUS = '5000+', gettext_lazy('5000+ nhân viên')
        S10000_PLUS = '10000+', gettext_lazy('10000+ nhân viên')

    class Market(models.TextChoices):
        DOMESTIC = 'domestic', gettext_lazy('Nội địa')
        ASIA = 'asia', gettext_lazy('Châu Á')
        EUROPE = 'europe', gettext_lazy('Châu Âu')
        AFRICA = 'africa', gettext_lazy('Châu Phi')
        AMERICA = 'america', gettext_lazy('Châu Mỹ')
        AUSTRALIA = 'australia', gettext_lazy('Châu Úc')

    class TargetCustomer(models.TextChoices):
        B2B = 'b2b', 'B2B'
        B2C = 'b2c', 'B2C'
        B2G = 'b2g', 'B2G'

    public_id = models.CharField(max_length=50, unique=True, editable=False)
    # Mã đọc qua điện thoại cho hỗ trợ/tra cứu (xem domain/company_code).
    code = models.CharField(max_length=COMPANY_CODE_LENGTH, unique=True, editable=False)
    slug = models.SlugField(max_length=255, unique=True, blank=True)
    business_type = models.CharField(
        max_length=20, choices=BusinessType.choices, default=BusinessType.ENTERPRISE
    )
    # Với hộ kinh doanh là MST người đại diện. Chuỗi rỗng được chuẩn hoá về
    # NULL ở save(); API chỉ nhận mã 10 hoặc 13 chữ số.
    # NULL = chưa khai MST: API trả null và truy vấn lọc theo tax_code__isnull.
    tax_code = models.CharField(max_length=100, null=True, blank=True)  # noqa: DJ001
    company_name = models.CharField(max_length=255)
    trade_name = models.CharField(max_length=255, blank=True)
    # Materialized accent/case-folded names keep public substring search on a
    # trigram index. They are internal query fields and are never serialized.
    company_name_search = models.CharField(max_length=255, blank=True, editable=False)
    trade_name_search = models.CharField(max_length=255, blank=True, editable=False)
    trade_name_same_as_registered = models.BooleanField(default=False)
    logo_url = models.TextField(blank=True)
    has_no_logo = models.BooleanField(default=False)
    cover_image_url = models.TextField(blank=True)
    website_url = models.TextField(blank=True)
    has_no_website = models.BooleanField(default=False)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    company_size = models.CharField(max_length=100, choices=Size.choices, blank=True)
    description = models.TextField(blank=True)
    employee_benefits = models.TextField(blank=True)
    # Page content (ADR-0017). Like every column above, written only by an
    # approved update request; validated in ``services.company_page_content``.
    headline = models.CharField(max_length=160, blank=True)
    culture = models.TextField(blank=True)
    # Canonical YouTube or Vimeo watch URL; the embed URL is derived on read.
    video_url = models.TextField(blank=True)
    # ``{network: https URL}`` for the networks of ``employers.page_content``.
    social_links = models.JSONField(default=dict, blank=True)
    # Danh sách giá trị enum Market/TargetCustomer; để JSON vì hiếm khi cần
    # filter — nâng thành bảng riêng nếu về sau có nhu cầu truy vấn.
    markets = models.JSONField(default=list, blank=True)
    target_customers = models.JSONField(default=list, blank=True)
    industries = models.ManyToManyField(
        Industry, through='CompanyIndustry', blank=True, related_name='companies'
    )
    founded_year = models.IntegerField(null=True, blank=True)
    has_brand_page = models.BooleanField(
        default=False,
        help_text='Bật trang thương hiệu — tin tuyển dụng hiển thị dưới URL /brand/... với header công ty',
    )
    # Moderation switch for the public page. Write it with QuerySet.update()
    # only: save() moves updated_at, the optimistic-lock base of update requests.
    content_policy_hold = models.BooleanField(default=False, db_index=True)
    # Page content of a company publishes at once and is reviewed afterwards;
    # an administrator turns this on to send it back through update requests.
    # Same write rule as the hold.
    content_review_required = models.BooleanField(default=False)
    # Number of CompanyFollow rows. Same rule as the hold: QuerySet.update()
    # with F() only, in the transaction that adds or removes the follow row.
    follower_count = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='companies_created'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = 'companies'
        indexes = [
            GinIndex(
                fields=['company_name_search'],
                name='idx_company_name_trgm',
                opclasses=['gin_trgm_ops'],
            ),
            GinIndex(
                fields=['trade_name_search'],
                name='idx_trade_name_trgm',
                opclasses=['gin_trgm_ops'],
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(code__regex=COMPANY_CODE_REGEX), name='chk_companies_code_format'
            ),
        ]

    def __str__(self):
        return self.company_name

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('co')
        if not self.code:
            self.code = new_unique_code(Company.objects, 'code', random_company_code)
        if not self.slug:
            base_slug = slugify(self.company_name) or 'company'
            self.slug = base_slug
            if (
                base_slug in RESERVED_COMPANY_SLUGS
                or Company.objects.filter(slug=base_slug).exclude(pk=self.pk).exists()
            ):
                self.slug = f'{base_slug}-{self.public_id.lower()}'
        self.tax_code = self.tax_code or None
        self.company_name_search = fold_accents(self.company_name)
        self.trade_name_search = fold_accents(self.trade_name)
        update_fields = kwargs.get('update_fields')
        if update_fields is not None:
            update_fields = set(update_fields)
            if 'company_name' in update_fields:
                update_fields.add('company_name_search')
            if 'trade_name' in update_fields:
                update_fields.add('trade_name_search')
            kwargs['update_fields'] = update_fields
        super().save(*args, **kwargs)

    @property
    def display_name(self):
        return self.trade_name.strip() or self.company_name

    @property
    def public_page_path(self):
        return f'/cong-ty/{self.slug}'

    @property
    def public_headquarters(self):
        """Address safe for public surfaces.

        A household business usually registers the owner's home, so only an
        enterprise address may leave the employer and admin portals.
        """
        if self.business_type != self.BusinessType.ENTERPRISE:
            return ''
        return self.address.strip()


class CompanyIndustry(models.Model):
    """Lĩnh vực hoạt động của công ty; đúng 1 lĩnh vực chính (`is_primary`)
    và lĩnh vực chính hiển nhiên nằm trong các lĩnh vực đã chọn (cùng hàng)."""

    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, related_name='company_industries', db_index=False
    )
    industry = models.ForeignKey(Industry, on_delete=models.CASCADE, related_name='+')
    is_primary = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = 'company industries'
        constraints = [
            models.UniqueConstraint(fields=['company', 'industry'], name='uniq_company_industry'),
            models.UniqueConstraint(
                fields=['company'],
                condition=models.Q(is_primary=True),
                name='uniq_company_primary_industry',
            ),
        ]

    def __str__(self):
        return f'{self.company_id}:{self.industry_id}{" *" if self.is_primary else ""}'


class CompanyImage(models.Model):
    """Ảnh giới thiệu công ty (địa điểm làm việc, sản phẩm, hoạt động).
    Khuyến nghị tỉ lệ 3:2 (1200x800) — validate ở API, không ràng buộc DB."""

    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='images')
    image_url = models.TextField()
    caption = models.CharField(max_length=255, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f'{self.company_id}:{self.image_url[:50]}'


class CompanyMediaUpload(models.Model):
    """Audit link from a scanned private original to its public image derivative."""

    class Kind(models.TextChoices):
        LOGO = 'logo', 'Logo'
        COVER = 'cover', gettext_lazy('Ảnh bìa')
        GALLERY = 'gallery', gettext_lazy('Ảnh giới thiệu')

    public_id = models.CharField(max_length=50, unique=True, editable=False)
    company = models.ForeignKey(
        Company,
        on_delete=models.PROTECT,
        related_name='media_upload_records',
        db_index=False,
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='+',
    )
    update_request = models.ForeignKey(
        'CompanyUpdateRequest',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='media_upload_records',
    )
    update_revision = models.ForeignKey(
        'CompanyUpdateRevision',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='attached_media_uploads',
    )
    upload_asset = models.OneToOneField(
        'uploads.UploadAsset',
        on_delete=models.PROTECT,
        related_name='employer_company_media',
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    public_path = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(
                fields=['company', 'kind', '-created_at'],
                name='emp_media_company_kind_idx',
            ),
        ]

    def __str__(self):
        return f'{self.public_id}:{self.kind}'

    def save(self, *args, **kwargs):
        if not self.public_id:
            self.public_id = generate_public_id('cma')
        super().save(*args, **kwargs)
