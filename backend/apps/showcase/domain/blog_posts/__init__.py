"""Kho bài viết cẩm nang đăng dần theo lịch biên tập (``services.blog``).

Danh sách đầy đủ, theo thứ tự đăng, ở ``catalog``.

Mỗi bài: ``slug``, ``category`` (slug danh mục blog), ``title``, ``summary``,
``seo_title``, ``seo_description``, ``tags`` (slug, tên ở ``TAG_NAMES``), ``images``
(nhóm ảnh stock cho ảnh bìa) và ``content`` (HTML theo allowlist blog).
"""
