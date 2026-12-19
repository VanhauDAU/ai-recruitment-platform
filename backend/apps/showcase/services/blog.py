"""Lịch biên tập: mỗi lần lên một bài chưa đăng trong kho bài viết sẵn, kèm ảnh bìa."""

from django.contrib.auth import get_user_model
from django.db import transaction

from apps.blog.models import Post, PostCategory, Tag
from apps.blog.services import create_post, publish_post

from ..domain.blog_posts.catalog import POSTS, TAG_NAMES
from .media import stock_image


def editorial_author():
    """Tài khoản quản trị đứng tên bài (như ``seed_blog_posts``)."""
    users = get_user_model().objects.filter(is_active=True, is_staff=True)
    return users.order_by('-is_superuser', 'id').first()


def next_post_spec():
    published = set(
        Post.objects.filter(slug__in=[p['slug'] for p in POSTS]).values_list('slug', flat=True)
    )
    return next((spec for spec in POSTS if spec['slug'] not in published), None)


def remaining_posts():
    return len(POSTS) - Post.objects.filter(slug__in=[p['slug'] for p in POSTS]).count()


@transaction.atomic
def publish_next_post(rnd, *, now):
    """Đăng bài kế tiếp; ``None`` khi kho đã dùng hết hoặc chưa có admin/danh mục."""
    spec = next_post_spec()
    author = editorial_author()
    category = PostCategory.objects.filter(slug=spec['category']).first() if spec else None
    if spec is None or author is None or category is None:
        return None
    used = Post.objects.exclude(thumbnail_url='').values_list('thumbnail_url', flat=True)
    tags = [
        Tag.objects.get_or_create(slug=slug, defaults={'name': TAG_NAMES.get(slug, slug)})[0]
        for slug in spec['tags']
    ]
    post = create_post(
        actor=author,
        validated_data={
            'title': spec['title'],
            'slug': spec['slug'],
            'category': category,
            'summary': spec['summary'],
            'content': spec['content'],
            'seo_title': spec['seo_title'],
            'seo_description': spec['seo_description'],
            'thumbnail_url': stock_image(rnd, *spec['images'], avoid=list(used)),
            'published_at': now,
        },
        tags=tags,
    )
    return publish_post(post=post, actor=author)
