"""Tín hiệu của danh mục kỹ năng cho các app phụ thuộc vào nó."""

from django.dispatch import Signal

skill_merged = Signal()

skills_changed = Signal()
