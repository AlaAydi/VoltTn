import json
from pathlib import Path

import joblib
import pandas as pd
import sklearn
import xgboost
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.frozen import FrozenEstimator
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    f1_score,
    log_loss,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from xgboost import XGBClassifier


ROOT = Path(__file__).resolve().parents[2]
TRAIN_PATH = ROOT / "ml" / "data" / "processed" / "client_train_features.csv"
ARTIFACT_DIR = ROOT / "ml" / "artifacts"
REPORT_DIR = ROOT / "ml" / "reports"
MODEL_PATH = ARTIFACT_DIR / "fraud_model.joblib"
METRICS_PATH = REPORT_DIR / "validation_metrics.json"
PREDICTIONS_PATH = REPORT_DIR / "validation_predictions.csv"

TARGET = "target"
ID_COLUMN = "client_id"
CATEGORICAL_COLUMNS = [
    "district",
    "client_catg",
    "region",
    "counter_statue_mode",
    "tarif_type_mode",
    "counter_code_mode",
    "reading_remarque_mode",
    "counter_type_mode",
]
THRESHOLDS_TO_REVIEW = [0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]
MAX_ALERTS_PER_VALIDATION_BATCH = 1033
RANDOM_STATE = 42


def load_training_data() -> pd.DataFrame:
    if not TRAIN_PATH.is_file():
        raise FileNotFoundError(
            f"{TRAIN_PATH} introuvable. Lance d'abord ml/src/prepare_data.py."
        )

    data = pd.read_csv(
        TRAIN_PATH,
        dtype={
            ID_COLUMN: "string",
            **{column: "string" for column in CATEGORICAL_COLUMNS},
        },
    )
    required = {ID_COLUMN, TARGET, *CATEGORICAL_COLUMNS}
    missing = required.difference(data.columns)
    if missing:
        raise ValueError(f"Colonnes requises manquantes : {sorted(missing)}")
    if data[ID_COLUMN].isna().any() or data[ID_COLUMN].duplicated().any():
        raise ValueError("client_id doit être renseigné et unique dans les données préparées.")
    if data[TARGET].isna().any() or set(data[TARGET].unique()) != {0, 1}:
        raise ValueError("target doit contenir exactement les deux labels 0 et 1.")

    return data


def build_pipeline(numeric_columns: list[str], positive_weight: float) -> Pipeline:
    numeric_pipeline = Pipeline(
        steps=[("imputer", SimpleImputer(strategy="median"))]
    )
    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "one_hot",
                OneHotEncoder(
                    handle_unknown="ignore",
                    min_frequency=20,
                    sparse_output=True,
                ),
            ),
        ]
    )
    preprocessor = ColumnTransformer(
        transformers=[
            ("numeric", numeric_pipeline, numeric_columns),
            ("categorical", categorical_pipeline, CATEGORICAL_COLUMNS),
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
    return Pipeline(
        steps=[("preprocessor", preprocessor), ("classifier", classifier)]
    )


def threshold_metrics(
    y_true: pd.Series, probabilities: pd.Series
) -> dict[str, dict[str, float | int]]:
    results = {}
    for threshold in THRESHOLDS_TO_REVIEW:
        predictions = probabilities >= threshold
        results[str(threshold)] = {
            "precision": float(precision_score(y_true, predictions, zero_division=0)),
            "recall": float(recall_score(y_true, predictions, zero_division=0)),
            "f1": float(f1_score(y_true, predictions, zero_division=0)),
            "alerts": int(predictions.sum()),
            "alert_rate": float(predictions.mean()),
        }
    return results


def main() -> None:
    data = load_training_data()
    feature_columns = [
        column for column in data.columns if column not in {ID_COLUMN, TARGET}
    ]
    numeric_columns = [
        column for column in feature_columns if column not in CATEGORICAL_COLUMNS
    ]
    if not numeric_columns:
        raise ValueError("Aucune variable numérique disponible pour l'entraînement.")

    X = data[feature_columns]
    y = data[TARGET].astype("int8")
    X_development, X_validation, y_development, y_validation, _, id_validation = (
        train_test_split(
            X,
            y,
            data[ID_COLUMN],
            test_size=0.2,
            random_state=RANDOM_STATE,
            stratify=y,
        )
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

    baseline = DummyClassifier(strategy="prior")
    baseline.fit(X_model_train, y_model_train)
    baseline_probabilities = baseline.predict_proba(X_validation)[:, 1]

    base_pipeline = build_pipeline(numeric_columns, positive_weight)
    base_pipeline.fit(X_model_train, y_model_train)
    raw_probabilities = base_pipeline.predict_proba(X_validation)[:, 1]

    calibrated_model = CalibratedClassifierCV(
        estimator=FrozenEstimator(base_pipeline),
        method="sigmoid",
    )
    calibrated_model.fit(X_calibration, y_calibration)
    calibrated_probabilities = calibrated_model.predict_proba(X_validation)[:, 1]
    validation_probabilities = pd.Series(
        calibrated_probabilities, index=y_validation.index
    )

    raw_probability_metrics = {
        "pr_auc": float(average_precision_score(y_validation, raw_probabilities)),
        "roc_auc": float(roc_auc_score(y_validation, raw_probabilities)),
        "brier_score": float(brier_score_loss(y_validation, raw_probabilities)),
        "log_loss": float(log_loss(y_validation, raw_probabilities)),
    }
    thresholds = threshold_metrics(y_validation, validation_probabilities)
    eligible_thresholds = [
        (float(threshold), values)
        for threshold, values in thresholds.items()
        if values["alerts"] <= MAX_ALERTS_PER_VALIDATION_BATCH
    ]
    if not eligible_thresholds:
        raise ValueError(
            "Aucun seuil testé ne respecte la capacité maximale d'alertes."
        )
    selected_threshold, selected_threshold_metrics = max(
        eligible_thresholds,
        key=lambda item: item[1]["f1"],
    )

    metrics = {
        "validation": {
            "rows": int(len(y_validation)),
            "positive_clients": int(y_validation.sum()),
            "positive_rate": float(y_validation.mean()),
            "pr_auc": float(
                average_precision_score(y_validation, calibrated_probabilities)
            ),
            "roc_auc": float(
                roc_auc_score(y_validation, calibrated_probabilities)
            ),
            "brier_score": float(
                brier_score_loss(y_validation, calibrated_probabilities)
            ),
            "log_loss": float(log_loss(y_validation, calibrated_probabilities)),
            "thresholds": thresholds,
        },
        "operational_threshold_candidate": {
            "threshold": selected_threshold,
            "max_alerts_per_validation_batch": MAX_ALERTS_PER_VALIDATION_BATCH,
            "selection_rule": "F1 maximal parmi les seuils testés respectant la capacité.",
            **selected_threshold_metrics,
        },
        "uncalibrated_model_on_validation": raw_probability_metrics,
        "baseline": {
            "name": "DummyClassifier(strategy='prior')",
            "pr_auc": float(
                average_precision_score(y_validation, baseline_probabilities)
            ),
            "roc_auc": float(
                roc_auc_score(y_validation, baseline_probabilities)
            ),
        },
        "training": {
            "rows": int(len(y_model_train)),
            "positive_clients": int(y_model_train.sum()),
            "negative_clients": int((y_model_train == 0).sum()),
            "scale_pos_weight": positive_weight,
            "random_state": RANDOM_STATE,
            "feature_count": len(feature_columns),
            "categorical_features": CATEGORICAL_COLUMNS,
            "numeric_features": numeric_columns,
        },
        "calibration": {
            "method": "sigmoid",
            "rows": int(len(y_calibration)),
            "positive_clients": int(y_calibration.sum()),
            "note": "Le calibrateur est ajusté uniquement sur le jeu calibration.",
        },
        "versions": {
            "pandas": pd.__version__,
            "scikit_learn": sklearn.__version__,
            "xgboost": xgboost.__version__,
        },
        "note": (
            "La calibration sigmoid est evaluee sur un jeu validation reserve. "
            "Les seuils sont des candidats a choisir selon la capacite d'inspection; "
            "aucun seuil de production n'est selectionne automatiquement."
        ),
    }

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model": calibrated_model,
            "alert_threshold": selected_threshold,
            "feature_columns": feature_columns,
            "categorical_columns": CATEGORICAL_COLUMNS,
            "positive_class": 1,
        },
        MODEL_PATH,
    )
    METRICS_PATH.write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    pd.DataFrame(
        {
            ID_COLUMN: id_validation.reset_index(drop=True),
            TARGET: y_validation.reset_index(drop=True),
            "uncalibrated_probability": raw_probabilities,
            "fraud_probability": calibrated_probabilities,
            "risk_score_100": (calibrated_probabilities * 100).round(2),
            "flag_for_review": calibrated_probabilities >= selected_threshold,
        }
    ).to_csv(PREDICTIONS_PATH, index=False)

    print(f"Clients entraînement modèle: {len(y_model_train):,}")
    print(f"Clients calibration: {len(y_calibration):,}")
    print(f"Clients validation: {len(y_validation):,}")
    print(f"Baseline PR-AUC: {metrics['baseline']['pr_auc']:.4f}")
    print(f"PR-AUC non calibrée: {raw_probability_metrics['pr_auc']:.4f}")
    print(f"Modèle PR-AUC: {metrics['validation']['pr_auc']:.4f}")
    print(f"Modèle ROC-AUC: {metrics['validation']['roc_auc']:.4f}")
    print(f"Brier score calibré: {metrics['validation']['brier_score']:.4f}")
    print(
        "Seuil candidat:",
        selected_threshold,
        "| alertes:",
        selected_threshold_metrics["alerts"],
        "| précision:",
        f"{selected_threshold_metrics['precision']:.4f}",
        "| rappel:",
        f"{selected_threshold_metrics['recall']:.4f}",
        "| F1:",
        f"{selected_threshold_metrics['f1']:.4f}",
    )
    print("Métriques par seuil:", metrics["validation"]["thresholds"])
    print(f"Modèle enregistré: {MODEL_PATH}")
    print(f"Rapport enregistré: {METRICS_PATH}")
    print(f"Scores de validation enregistrés: {PREDICTIONS_PATH}")


if __name__ == "__main__":
    main()
