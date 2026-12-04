"""Mốc quy đổi cosine thành điểm 0–100, theo từng phiên bản mô hình.

Cosine của E5 dồn trong một khoảng hẹp, nên mỗi phép so được hiệu chuẩn tuyến tính
giữa hai mốc: `low` → 0 điểm, `high` → 100 điểm. Mô hình gốc đo theo nhãn yếu
(`ml/scripts/calibrate.py`: trung vị cặp khác ngành, phân vị 90 cặp khớp mạnh); mô hình
fine-tune đo trên tập hiệu chỉnh có nhãn (`ml/scripts/calibrate_scale.py`).
"""

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Calibration:
    document: tuple
    title: tuple
    skill: float
    requirement_met: float
    requirement_partial: float
    semantic_skills: bool = False


class UnknownModelVersion(KeyError):
    """Phiên bản mô hình chưa có mốc: phải đo rồi thêm vào bảng, không được đoán."""


CALIBRATIONS = {
    'hashing-v1': Calibration(
        document=(0.05, 0.6),
        title=(0.0, 0.7),
        skill=0.6,
        requirement_met=0.45,
        requirement_partial=0.25,
    ),
    'e5-base-zs-v1': Calibration(
        document=(0.817, 0.889),
        title=(0.807, 0.918),
        skill=0.846,
        requirement_met=0.855,
        requirement_partial=0.838,
    ),
    'e5-base-ft-v1': Calibration(
        document=(0.132, 0.809),
        title=(0.338, 0.840),
        skill=0.80,
        requirement_met=0.64,
        requirement_partial=0.47,
    ),
    'e5-base-wise-v1': Calibration(
        document=(0.204, 0.772),
        title=(0.530, 0.851),
        skill=0.80,
        requirement_met=0.63,
        requirement_partial=0.49,
    ),
}


RERANKER_THRESHOLDS = {
    'hashing-ce-v1': (0.6, 0.3),
    'req-ce-v1': (0.853, 0.063),
}


def reranker_thresholds(version):
    """Ngưỡng của một cross-encoder; phiên bản chưa đo thì báo lỗi thay vì đoán."""
    try:
        return RERANKER_THRESHOLDS[version]
    except KeyError:
        raise UnknownModelVersion(f'Chưa có ngưỡng cho cross-encoder {version!r}.') from None


def calibration_for(model_version):
    try:
        return CALIBRATIONS[model_version]
    except KeyError:
        raise UnknownModelVersion(
            f'Chưa có mốc quy đổi cho mô hình {model_version!r}; đo bằng '
            'ml/scripts/calibrate_scale.py rồi thêm vào CALIBRATIONS.'
        ) from None


def to_score(similarity, marks):
    low, high = marks
    return float(np.clip((similarity - low) / (high - low), 0.0, 1.0) * 100)
