# Kết quả trên tập vàng, phần test

200 cặp của 20 tin; số cặp theo nhãn 0–4: 53, 86, 34, 10, 17. Nhãn do Claude gán theo `ml/labeling/rubric.md`.
Khoảng tin cậy 95% là bootstrap lấy mẫu lại theo tin. Tạo bằng `ml/scripts/evaluate.py`.

NDCG@5 khi xếp CV ngẫu nhiên là 0,478: mỗi tin chỉ có 10 CV nên mức sàn cao.

| Phương án | Spearman | Khoảng tin cậy | NDCG@5 | Khoảng tin cậy | Số tin hơn BM25 |
| --- | ---: | --- | ---: | --- | ---: |
| TF-IDF | 0,388 | 0,233 đến 0,523 | 0,676 | 0,533 đến 0,790 | 4/20 |
| BM25 | 0,292 | 0,125 đến 0,470 | 0,685 | 0,548 đến 0,809 | – |
| Luật `profile-rule-v2` | 0,518 | 0,392 đến 0,612 | 0,835 | 0,740 đến 0,915 | 11/20 |
| Bi-encoder `e5-base-zs-v1` (cosine toàn văn) | 0,529 | 0,417 đến 0,610 | 0,706 | 0,623 đến 0,792 | 9/20 |
| hybrid | 0,674 | 0,564 đến 0,760 | 0,856 | 0,780 đến 0,922 | 12/20 |
| hybrid, bỏ nhóm kỹ năng thay thế (công thức `hybrid-v2`) | 0,678 | 0,553 đến 0,765 | 0,863 | 0,793 đến 0,922 | 12/20 |
| hybrid, bật khớp kỹ năng gần nghĩa | 0,617 | 0,482 đến 0,728 | 0,807 | 0,707 đến 0,894 | 10/20 |
| hybrid, bỏ hệ số liên quan | 0,651 | 0,511 đến 0,759 | 0,870 | 0,798 đến 0,932 | 12/20 |
| hybrid, tắt cả ba (công thức `hybrid-v1`) | 0,594 | 0,437 đến 0,723 | 0,837 | 0,727 đến 0,920 | 10/20 |
| Bi-encoder `e5-small-zs-v1` (cosine toàn văn) | 0,480 | 0,376 đến 0,561 | 0,742 | 0,656 đến 0,820 | 9/20 |
| Bi-encoder `minilm-l12-zs-v1` (cosine toàn văn) | 0,288 | 0,177 đến 0,427 | 0,687 | 0,587 đến 0,789 | 9/20 |
| Bi-encoder `e5-base-ft-v1` (cosine toàn văn) | 0,643 | 0,548 đến 0,724 | 0,818 | 0,743 đến 0,890 | 12/20 |
| hybrid với `e5-base-ft-v1` | 0,714 | 0,609 đến 0,793 | 0,907 | 0,842 đến 0,957 | 14/20 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1` | 0,699 | 0,598 đến 0,779 | 0,886 | 0,821 đến 0,941 | 12/20 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | 0,669 | 0,539 đến 0,766 | 0,889 | 0,829 đến 0,941 | 12/20 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | 0,714 | 0,621 đến 0,792 | 0,907 | 0,838 đến 0,957 | 14/20 |
| Bi-encoder `e5-base-wise-v1` (cosine toàn văn) | 0,678 | 0,575 đến 0,769 | 0,825 | 0,746 đến 0,899 | 12/20 |
| hybrid với `e5-base-wise-v1` | 0,718 | 0,627 đến 0,792 | 0,907 | 0,835 đến 0,959 | 14/20 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1` | 0,704 | 0,600 đến 0,780 | 0,886 | 0,817 đến 0,940 | 12/20 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | 0,673 | 0,552 đến 0,760 | 0,871 | 0,806 đến 0,931 | 11/20 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | 0,718 | 0,633 đến 0,787 | 0,907 | 0,842 đến 0,956 | 14/20 |

## Thang điểm của `hybrid`

Kappa bậc hai giữa mức hiển thị và nhãn; điểm của 53 cặp nhãn 0 (khác ngành).

| Phương án | Kappa mức hiển thị | Nhãn 0: trung vị | Nhãn 0: cao nhất | Nhãn 0: từ 50 điểm |
| --- | ---: | ---: | ---: | ---: |
| hybrid | 0,609 | 10 | 60 | 2 |
| hybrid, bỏ nhóm kỹ năng thay thế (công thức `hybrid-v2`) | 0,624 | 9 | 60 | 2 |
| hybrid, bật khớp kỹ năng gần nghĩa | 0,611 | 11 | 69 | 6 |
| hybrid, bỏ hệ số liên quan | 0,607 | 24 | 63 | 4 |
| hybrid, tắt cả ba (công thức `hybrid-v1`) | 0,631 | 27 | 77 | 8 |
| hybrid với `e5-base-ft-v1` | 0,601 | 5 | 50 | 1 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1` | 0,612 | 8 | 50 | 1 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | 0,658 | 12 | 54 | 3 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | 0,601 | 5 | 50 | 1 |
| hybrid với `e5-base-wise-v1` | 0,640 | 6 | 50 | 1 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1` | 0,651 | 8 | 51 | 2 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | 0,639 | 13 | 55 | 2 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | 0,640 | 6 | 50 | 1 |

Điểm trung bình theo nhãn (tăng dần):

| Nhãn 0 | Nhãn 1 | Nhãn 2 | Nhãn 3 | Nhãn 4 |
| ---: | ---: | ---: | ---: | ---: |
| 14 | 29 | 51 | 54 | 68 |

Số cặp theo mức hiển thị và nhãn (mức đúng của nhãn: 0–1 chưa phù hợp, 2 tương đối, 3 phù hợp, 4 rất phù hợp):

| Mức hiển thị | Nhãn 0 | Nhãn 1 | Nhãn 2 | Nhãn 3 | Nhãn 4 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chưa phù hợp | 51 | 78 | 15 | 3 | 4 |
| Tương đối phù hợp | 2 | 3 | 13 | 4 | 3 |
| Phù hợp | 0 | 4 | 5 | 1 | 3 |
| Rất phù hợp | 0 | 1 | 1 | 2 | 7 |

## So với `hybrid` (bootstrap ghép cặp)

Hiệu số phương án trừ `hybrid`, đo trên cùng bộ tin ở mỗi vòng bootstrap. In đậm khi khoảng
tin cậy 95% không chứa 0; còn lại là chưa kết luận được.

| Phương án | Δ Spearman | Khoảng tin cậy | Δ NDCG@5 | Khoảng tin cậy |
| --- | ---: | --- | ---: | --- |
| TF-IDF | **-0,286** | -0,440 đến -0,125 | **-0,180** | -0,339 đến -0,033 |
| BM25 | **-0,382** | -0,529 đến -0,219 | **-0,172** | -0,333 đến -0,016 |
| Luật `profile-rule-v2` | **-0,156** | -0,234 đến -0,069 | -0,021 | -0,058 đến 0,010 |
| Bi-encoder `e5-base-zs-v1` (cosine toàn văn) | **-0,145** | -0,238 đến -0,039 | **-0,150** | -0,229 đến -0,074 |
| hybrid, bỏ nhóm kỹ năng thay thế (công thức `hybrid-v2`) | +0,004 | -0,000 đến 0,012 | +0,006 | 0,000 đến 0,018 |
| hybrid, bật khớp kỹ năng gần nghĩa | **-0,057** | -0,126 đến -0,003 | **-0,050** | -0,108 đến -0,002 |
| hybrid, bỏ hệ số liên quan | -0,023 | -0,066 đến 0,018 | **+0,013** | 0,001 đến 0,028 |
| hybrid, tắt cả ba (công thức `hybrid-v1`) | **-0,079** | -0,162 đến -0,006 | -0,019 | -0,077 đến 0,029 |
| Bi-encoder `e5-small-zs-v1` (cosine toàn văn) | **-0,194** | -0,266 đến -0,112 | **-0,114** | -0,211 đến -0,022 |
| Bi-encoder `minilm-l12-zs-v1` (cosine toàn văn) | **-0,386** | -0,488 đến -0,261 | **-0,170** | -0,312 đến -0,026 |
| Bi-encoder `e5-base-ft-v1` (cosine toàn văn) | -0,030 | -0,128 đến 0,112 | -0,039 | -0,120 đến 0,044 |
| hybrid với `e5-base-ft-v1` | +0,040 | -0,002 đến 0,094 | **+0,050** | 0,017 đến 0,101 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1` | +0,025 | -0,040 đến 0,092 | +0,030 | -0,011 đến 0,081 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | -0,005 | -0,062 đến 0,049 | +0,032 | -0,002 đến 0,067 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | +0,040 | -0,002 đến 0,094 | **+0,050** | 0,017 đến 0,101 |
| Bi-encoder `e5-base-wise-v1` (cosine toàn văn) | +0,004 | -0,107 đến 0,169 | -0,031 | -0,108 đến 0,052 |
| hybrid với `e5-base-wise-v1` | +0,045 | -0,001 đến 0,111 | **+0,051** | 0,016 đến 0,103 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1` | +0,030 | -0,030 đến 0,105 | +0,029 | -0,011 đến 0,083 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | -0,000 | -0,047 đến 0,050 | +0,015 | -0,023 đến 0,053 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | +0,045 | -0,001 đến 0,111 | **+0,051** | 0,016 đến 0,103 |

## Cặp khác ngôn ngữ (tin và CV một Việt một Anh)

| Phương án | Số cặp | Spearman |
| --- | ---: | ---: |
| TF-IDF | 53 | 0,732 |
| BM25 | 53 | 0,721 |
| Luật `profile-rule-v2` | 53 | 0,670 |
| Bi-encoder `e5-base-zs-v1` (cosine toàn văn) | 53 | 0,769 |
| hybrid | 53 | 0,844 |
| hybrid, bỏ nhóm kỹ năng thay thế (công thức `hybrid-v2`) | 53 | 0,848 |
| hybrid, bật khớp kỹ năng gần nghĩa | 53 | 0,831 |
| hybrid, bỏ hệ số liên quan | 53 | 0,812 |
| hybrid, tắt cả ba (công thức `hybrid-v1`) | 53 | 0,817 |
| Bi-encoder `e5-small-zs-v1` (cosine toàn văn) | 53 | 0,698 |
| Bi-encoder `minilm-l12-zs-v1` (cosine toàn văn) | 53 | 0,232 |
| Bi-encoder `e5-base-ft-v1` (cosine toàn văn) | 53 | 0,727 |
| hybrid với `e5-base-ft-v1` | 53 | 0,837 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1` | 53 | 0,824 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | 53 | 0,827 |
| hybrid với `e5-base-ft-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | 53 | 0,837 |
| Bi-encoder `e5-base-wise-v1` (cosine toàn văn) | 53 | 0,765 |
| hybrid với `e5-base-wise-v1` | 53 | 0,845 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1` | 53 | 0,839 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, thêm độ phủ yêu cầu vào mức liên quan | 53 | 0,831 |
| hybrid với `e5-base-wise-v1` và `req-ce-v1`, không dùng để nhận kỹ năng | 53 | 0,845 |
