"""Khóa cấu hình bật/tắt từng chỗ dùng của đối sánh CV–tin (nhóm `ai` ở Cấu hình hệ thống).

Đặt ở `domain` vì cả services (ghi, xếp task) lẫn selectors (đọc cho API) đều cần,
mà hai tầng đó không import lẫn nhau.
"""

CANDIDATE_FIT_FLAG = 'ai_job_match_enabled'
SEMANTIC_RECOMMENDATION_FLAG = 'ai_job_recommendation_semantic_enabled'
APPLICATION_RANKING_FLAG = 'ai_application_ranking_enabled'
CANDIDATE_SEARCH_FLAG = 'ai_candidate_search_enabled'

FEATURE_FLAGS = (
    CANDIDATE_FIT_FLAG,
    SEMANTIC_RECOMMENDATION_FLAG,
    APPLICATION_RANKING_FLAG,
    CANDIDATE_SEARCH_FLAG,
)
