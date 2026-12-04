"""Đường dẫn dữ liệu dùng chung cho các script trong `ml/scripts/` (xem `ml/README.md`)."""

from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
ML_DIR = REPO_ROOT / 'ml'
DATA_DIR = ML_DIR / 'data'
MODELS_DIR = ML_DIR / 'models'

JD_DIR = DATA_DIR / 'jd'
JD_INPUT = JD_DIR / 'jd_input.xlsx'
JD_IMPORT_MAP = JD_DIR / 'jd_import_map.json'

CV_DIR = DATA_DIR / 'cv'
CV_INVENTORY = CV_DIR / 'cv_inventory.xlsx'
SYNTHETIC_CV_DIR = CV_DIR / 'synthetic'
CV_MANIFEST = SYNTHETIC_CV_DIR / 'manifest.json'
TRAIN_CV_DIR = CV_DIR / 'train'
TRAIN_CV_MANIFEST = TRAIN_CV_DIR / 'manifest.json'
CV_PDF_SYSTEM_DIR = CV_DIR / 'pdf' / 'system'
CV_PDF_TOPCV_DIR = CV_DIR / 'pdf' / 'topcv'

LABELING_DIR = ML_DIR / 'labeling'
GOLD_SHEET = LABELING_DIR / 'gold_pairs.xlsx'
GOLD_SHEET_2 = LABELING_DIR / 'gold_pairs_2.xlsx'
GOLD_CLAUDE_SHEETS = [LABELING_DIR / 'gold_pairs_claude.xlsx', LABELING_DIR / 'gold_pairs_claude_2.xlsx']
SKILL_MERGE = LABELING_DIR / 'skill_merge.json'
AUDIT_PAIRS = LABELING_DIR / 'audit_pairs.json'
AUDIT_TEMPLATE = LABELING_DIR / 'audit_blind.template.html'
AUDIT_PAGE = LABELING_DIR / 'audit_blind.html'
AUDIT_HUMAN = LABELING_DIR / 'audit_human.json'
CALIBRATION_JOBS = LABELING_DIR / 'calibration_jobs.json'
LABELS_DIR = DATA_DIR / 'labels'
GOLD_POOL = LABELS_DIR / 'gold_pool.json'

REPORTS_DIR = ML_DIR / 'reports'

PROFILES_DIR = DATA_DIR / 'profiles'

EVAL_DIR = DATA_DIR / 'eval'

PUBLIC_DIR = DATA_DIR / 'public'

PAIRS_DIR = DATA_DIR / 'pairs'
