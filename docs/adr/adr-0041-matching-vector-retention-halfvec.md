# ADR-0041: Dọn tài liệu đối sánh của phiên bản cũ và lưu vector bằng halfvec

**Trạng thái:** Chấp nhận
**Ngày:** 04/12/2026
**Owner:** Backend `apps.matching` (tài liệu, chunk, lệnh vận hành)

## Bối cảnh

- `MatchDocument` được khóa theo (nguồn, `content_hash`, `extractor_version`,
  `model_version`). `is_current` chỉ có nghĩa trong cùng một cặp phiên bản, nên khi đổi bản
  trích xuất hoặc mô hình, các tài liệu cũ vẫn giữ `is_current=True` mãi và không code nào
  đọc lại chúng.
- Ngày 04/12, `matching_matchchunk` (575 MB, gần hết là vector 768 chiều float32 trong TOAST)
  và `matching_matchdocument` (70 MB) chiếm khoảng 80% DB. Phần lớn thuộc `e5-base-zs-v1` và
  `extract-v2…v5`.
- `MatchAnalysis.cv_document`/`job_document` là FK chỉ ghi, giữ tài liệu cũ sống mà kết quả
  phân tích đã nằm đủ trong `result_json`.
- Vector chỉ dùng cho cosine similarity; độ chính xác float32 thừa so với nhu cầu xếp hạng.

## Quyết định

1. **Chính sách giữ**: chỉ giữ tài liệu của đúng `EXTRACTOR_VERSION` và `model_version()`
   đang chạy. Tài liệu `is_current=False` của phiên bản đang chạy (nội dung CV/tin đã đổi)
   được giữ thêm 1 ngày rồi mới xóa, để yêu cầu đang xử lý không mất tài liệu.
2. **Lệnh `matching_prune_documents`**: mặc định chỉ in số tài liệu và chunk theo
   (loại, mô hình, bản trích xuất); `--apply` mới xóa, theo lô 500 tài liệu. Lệnh cảnh báo khi
   số tài liệu của phiên bản đang chạy ít hơn số tin hoặc CV cần đối sánh, tức là chưa
   backfill xong. Không chạy tự động: chỉ chạy sau `matching_backfill` khi đổi mô hình hoặc
   bản trích xuất, rồi `VACUUM (FULL, ANALYZE)` hai bảng.
3. **Bỏ FK** `MatchAnalysis.cv_document`/`job_document`.
4. **halfvec(768)** cho `MatchDocument.embedding` và `MatchChunk.embedding`
   (`HalfVectorField`, pgvector ≥ 0.7). Field vẫn đọc ra list số thực như `VectorField`, và
   mọi chỗ tính toán đã ép `np.asarray(..., dtype=np.float32)`, nên code đọc không đổi;
   encoder vẫn trả float32, PostgreSQL làm tròn khi ghi.

## Hệ quả

- Vector chiếm một nửa dung lượng; migration `ALTER COLUMN … TYPE halfvec(768)` viết lại hai
  bảng nên cũng thu hồi chỗ trống sau khi dọn.
- Làm tròn float16 đổi điểm cosine ở khoảng chữ số thứ tư. Đo trước/sau trên dữ liệu local
  (không dùng tập test của báo cáo): xem mục CHANGELOG ngày 04/12.
- Muốn so mô hình cũ với mô hình mới thì phải đánh giá trước khi dọn; sau `--apply` chỉ còn
  cách backfill lại.
- Quay về float32 chỉ cần đổi field và migration ngược; độ chính xác đã mất không lấy lại
  được, phải backfill lại nếu cần.
