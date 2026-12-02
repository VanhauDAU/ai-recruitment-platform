"""Bước 2 của đối sánh: câu → vector 768 chiều.

Hai bộ mã hóa, chọn bằng `MATCHING_ENCODER_BACKEND`:

- `sentence_transformers`: mô hình E5 (`MATCHING_MODEL_PATH`), chỉ chạy trong
  service `ml-worker` (image có torch). Theo quy ước của E5, câu của tin mang
  tiền tố `query: `, câu của CV mang `passage: `.
- `hashing`: băm từ thành vector, tất định, không cần torch. Dùng cho test và
  CI; không dùng để chấm thật.

Vector luôn được chuẩn hóa độ dài 1, nên tích vô hướng là cosine.
"""

import hashlib
import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

import numpy as np
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from ..domain import HASHING_MODEL_VERSION, model_version
from ..models import EMBEDDING_DIMENSIONS

__all__ = [
    'HashingEncoder',
    'SentenceTransformerEncoder',
    'get_encoder',
    'model_version',
    'verify_model_card',
]


_WORD = re.compile(r'[^\W_]+')


def _normalize(matrix):
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    return matrix / np.where(norms == 0, 1, norms)


def verify_model_card(path, version):
    """Thư mục mô hình phải mang đúng phiên bản đang cấu hình.

    Đường dẫn và tên phiên bản được cấu hình riêng. Đổi đường dẫn mà quên đổi tên thì vector
    của mô hình mới bị lưu dưới tên mô hình cũ và đem so với vector cũ. `model_card.json`
    do `ml/scripts/export_model.py`, `train.py` ghi kèm mô hình.
    """
    card = Path(path) / 'model_card.json'
    try:
        found = json.loads(card.read_text(encoding='utf-8')).get('model_version')
    except (OSError, ValueError) as error:
        raise ImproperlyConfigured(f'Không đọc được {card}: {error}') from error
    if found != version:
        raise ImproperlyConfigured(
            f'Mô hình ở {path} là {found!r} nhưng cấu hình ghi phiên bản {version!r}.'
        )


class HashingEncoder:
    """Mỗi từ (và cặp từ liền nhau) cộng ±1 vào một chiều chọn bằng SHA-1."""

    version = HASHING_MODEL_VERSION

    def _vector(self, text):
        words = _WORD.findall(unicodedata.normalize('NFC', text).casefold())
        vector = np.zeros(EMBEDDING_DIMENSIONS, dtype=np.float32)
        for token in words + [f'{a}_{b}' for a, b in zip(words, words[1:], strict=False)]:
            digest = hashlib.sha1(token.encode(), usedforsecurity=False).digest()
            index = int.from_bytes(digest[:4], 'big') % EMBEDDING_DIMENSIONS
            vector[index] += 1.0 if digest[4] % 2 else -1.0
        return vector

    def encode(self, texts, *, kind):
        if not texts:
            return np.zeros((0, EMBEDDING_DIMENSIONS), dtype=np.float32)
        return _normalize(np.stack([self._vector(text) for text in texts]))


class SentenceTransformerEncoder:
    """Mô hình E5 nạp một lần cho mỗi tiến trình worker (import torch trễ)."""

    PREFIXES = {'query': 'query: ', 'passage': 'passage: '}
    MAX_SEQ_LENGTH = 512
    BATCH_SIZE = 16

    def __init__(self, path, version, *, prefixes=None):
        from sentence_transformers import SentenceTransformer

        self.version = version
        # Mô hình không thuộc họ E5 (dùng khi so sánh trong thực nghiệm) không cần tiền tố.
        self._prefixes = self.PREFIXES if prefixes is None else prefixes
        self._model = SentenceTransformer(path, device='cpu')
        self._model.max_seq_length = self.MAX_SEQ_LENGTH

    def encode(self, texts, *, kind):
        if not texts:
            return np.zeros((0, EMBEDDING_DIMENSIONS), dtype=np.float32)
        prefix = self._prefixes[kind]
        vectors = self._model.encode(
            [prefix + text for text in texts],
            batch_size=self.BATCH_SIZE,
            normalize_embeddings=True,
            convert_to_numpy=True,
        )
        return np.asarray(vectors, dtype=np.float32)


@lru_cache(maxsize=1)
def get_encoder():
    if settings.MATCHING_ENCODER_BACKEND == 'hashing':
        return HashingEncoder()
    verify_model_card(settings.MATCHING_MODEL_PATH, settings.MATCHING_MODEL_VERSION)
    return SentenceTransformerEncoder(settings.MATCHING_MODEL_PATH, settings.MATCHING_MODEL_VERSION)
