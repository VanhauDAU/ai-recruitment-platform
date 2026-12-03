"""Tín hiệu của danh mục kỹ năng cho các app phụ thuộc vào nó."""

from django.dispatch import Signal

# Gửi sau khi một kỹ năng được gộp vào kỹ năng khác, trong cùng transaction.
# Tham số: `source_id` (kỹ năng đã xóa), `target` (kỹ năng giữ lại).
skill_merged = Signal()

# Gửi sau khi tên hoặc nhóm của kỹ năng đổi, trong cùng transaction.
# Tham số: `skill_ids` (danh sách id kỹ năng đã đổi).
skills_changed = Signal()
