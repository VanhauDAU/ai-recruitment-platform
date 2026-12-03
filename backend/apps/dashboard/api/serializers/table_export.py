from rest_framework import serializers

from common.files.xlsx_report import KINDS

# Một lần xuất chỉ là danh sách đang hiện trên màn hình (một trang dữ liệu).
MAX_ROWS = 2000
MAX_COLUMNS = 30
MAX_CELL_LENGTH = 4000


class TableExportColumnSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=120)
    kind = serializers.ChoiceField(choices=KINDS, default='text')


class TableExportSerializer(serializers.Serializer):
    """Bảng người dùng đang xem (cột + dòng đã lọc) để dựng tệp Excel có nhận diện ProCV."""

    title = serializers.CharField(max_length=200)
    scope = serializers.CharField(max_length=200, required=False, allow_blank=True)
    columns = TableExportColumnSerializer(many=True, min_length=1, max_length=MAX_COLUMNS)
    rows = serializers.ListField(
        child=serializers.ListField(child=serializers.JSONField(allow_null=True)),
        max_length=MAX_ROWS,
    )

    def validate_rows(self, rows):
        for row in rows:
            for value in row:
                if isinstance(value, (dict, list)):
                    raise serializers.ValidationError('Mỗi ô chỉ nhận chữ, số, đúng/sai hoặc rỗng.')
                if isinstance(value, str) and len(value) > MAX_CELL_LENGTH:
                    raise serializers.ValidationError(f'Mỗi ô tối đa {MAX_CELL_LENGTH} ký tự.')
        return rows

    def validate(self, attrs):
        width = len(attrs['columns'])
        if any(len(row) != width for row in attrs['rows']):
            raise serializers.ValidationError({'rows': 'Số ô của mỗi dòng phải bằng số cột.'})
        return attrs
