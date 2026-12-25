import json
from pathlib import Path

import joblib
import pandas as pd
import sklearn
import xgboost
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.frozen import FrozenEstimator
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    log_loss,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from xgboost import XGBClassifier

from train_model import RANDOM_STATE, TARGET, load_training_data


ROOT = Path(__file__).resolve().parents[2]
ARTIFACT_DIR = ROOT / "ml" / "artifacts"
REPORT_DIR = ROOT / "ml" / "reports"
MODEL_PATH = ARTIFACT_DIR / "volttn_anomaly_model.joblib"
METRICS_PATH = REPORT_DIR / "volttn_model_metrics.json"

FEATURE_MAP = {
    "period_count": "invoice_count",
    "meter_count": "counter_count",
    "period_months_mean": "months_number_mean",
    "period_months_max": "months_number_max",
    "total_consumption_sum": "total_consumption_sum",
    "total_consumption_mean": "total_consumption_mean",
    "total_consumption_std": "total_consumption_std",
    "total_consumption_max": "total_consumption_max",
    "history_span_days": "invoice_span_days",
}
FEATURE_COLUMNS = list(FEATURE_MAP)


def _build_pipeline(positive_weight: float) -> Pipeline:
    preprocessor = ColumnTransformer(
        transformers=[
            (
                "numeric",
                Pipeline(steps=[("imputer", SimpleImputer(strategy="median"))]),
                FEATURE_COLUMNS,
            )
        ],
        remainder="drop",
    )
    classifier = XGBClassifier(
        objective="binary:logistic",
        eval_metric="aucpr",
        n_estimators=500,
        learning_rate=0.05,
        max_depth=5,
        min_child_weight=2,
        subsample=0.8,
        colsample_bytree=0.8,
        reg_lambda=1.0,
        scale_pos_weight=positive_weight,
        tree_method="hist",
        n_jobs=-1,
        random_state=RANDOM_STATE,
    )
    return Pipeline(steps=[("preprocessor", preprocessor), ("classifier", classifier)])


def _prepare_features(data: pd.DataFrame) -> pd.DataFrame:
    missing = set(FEATURE_MAP.values()).difference(data.columns)
    if missing:
        raise ValueError(f"Features Kaggle nécessaires absentes : {sorted(missing)}")
    features = data[list(FEATURE_MAP.values())].copy()
    features.columns = FEATURE_COLUMNS
    if features.isna().any().any():
        raise ValueError("Les variables partagées contiennent des valeurs manquantes.")
    return features


def main() -> None:
    data = load_training_data()
    X = _prepare_features(data)
    y = data[TARGET].astype("int8")

    X_development, X_validation, y_development, y_validation = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=RANDOM_STATE,
        stratify=y,
    )
    X_model_train, X_calibration, y_model_train, y_calibration = train_test_split(
        X_development,
        y_development,
        test_size=0.15,
        random_state=RANDOM_STATE,
        stratify=y_development,
    )
    class_counts = y_model_train.value_counts()
    positive_weight = float(class_counts[0] / class_counts[1])

    validation_model = _build_pipeline(positive_weight)
    validation_model.fit(X_model_train, y_model_train)
    calibrated_model = CalibratedClassifierCV(
        estimator=FrozenEstimator(validation_model),
        method="sigmoid",
    )
    calibrated_model.fit(X_calibration, y_calibration)
    probabilities = calibrated_model.predict_proba(X_validation)[:, 1]

    validation_metrics = {
        "rows": int(len(y_validation)),
        "positive_rate": float(y_validation.mean()),
        "pr_auc": float(average_precision_score(y_validation, probabilities)),
        "roc_auc": float(roc_auc_score(y_validation, probabilities)),
        "brier_score": float(brier_score_loss(y_validation, probabilities)),
        "log_loss": float(log_loss(y_validation, probabilities)),
    }

    final_class_counts = y.value_counts()
    final_pipeline = _build_pipeline(float(final_class_counts[0] / final_class_counts[1]))
    final_model = CalibratedClassifierCV(
        estimator=final_pipeline,
        method="sigmoid",
        cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE),
        ensemble=False,
    )
    final_model.fit(X, y)

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model": final_model,
            "feature_columns": FEATURE_COLUMNS,
            "positive_class": 1,
            "calibration_method": "sigmoid",
            "training_source": "Kaggle STEG labeled clients, shared consumption features only",
        },
        MODEL_PATH,
    )
    report = {
        "training_rows": int(len(y)),
        "training_positive_rate": float(y.mean()),
        "feature_columns": FEATURE_COLUMNS,
        "validation": validation_metrics,
        "baseline_pr_auc": float(y_validation.mean()),
        "versions": {
            "pandas": pd.__version__,
            "scikit_learn": sklearn.__version__,
            "xgboost": xgboost.__version__,
        },
        "limitations": [
            "Validation is on STEG Kaggle customers, not VoltTn users.",
            "VoltTn user scores are experimental and require validation on authorized local labels.",
        ],
        "model_file": str(MODEL_PATH.relative_to(ROOT)),
    }
    METRICS_PATH.write_text(
        json.dumps(report, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Clients d'entraînement: {len(y):,}")
    print(f"PR-AUC validation: {validation_metrics['pr_auc']:.4f}")
    print(f"Baseline PR-AUC: {validation_metrics['positive_rate']:.4f}")
    print(f"ROC-AUC validation: {validation_metrics['roc_auc']:.4f}")
    print(f"Modèle VoltTn enregistré: {MODEL_PATH}")
    print(f"Métriques enregistrées: {METRICS_PATH}")


if __name__ == "__main__":
    main()
