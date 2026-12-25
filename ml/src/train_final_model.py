import json
from pathlib import Path

import joblib
import pandas as pd
import sklearn
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import StratifiedKFold

from train_model import (
    CATEGORICAL_COLUMNS,
    ID_COLUMN,
    RANDOM_STATE,
    TARGET,
    build_pipeline,
    load_training_data,
)


ROOT = Path(__file__).resolve().parents[2]
TEST_PATH = ROOT / "ml" / "data" / "processed" / "client_test_features.csv"
ARTIFACT_DIR = ROOT / "ml" / "artifacts"
REPORT_DIR = ROOT / "ml" / "reports"
MODEL_PATH = ARTIFACT_DIR / "fraud_model_final.joblib"
SCORES_PATH = REPORT_DIR / "client_test_scores.csv"
SUMMARY_PATH = REPORT_DIR / "final_scoring_summary.json"
ALERT_THRESHOLD = 0.30
MAX_ALERTS_PER_VALIDATION_BATCH = 1033


def load_test_data(expected_features: list[str]) -> tuple[pd.DataFrame, pd.Series]:
    if not TEST_PATH.is_file():
        raise FileNotFoundError(
            f"{TEST_PATH} introuvable. Lance d'abord ml/src/prepare_data.py."
        )

    test_data = pd.read_csv(
        TEST_PATH,
        dtype={
            ID_COLUMN: "string",
            **{column: "string" for column in CATEGORICAL_COLUMNS},
        },
    )
    if TARGET in test_data.columns:
        raise ValueError("Le fichier test ne doit pas contenir target.")
    if ID_COLUMN not in test_data.columns:
        raise ValueError(f"Colonne requise absente du jeu test : {ID_COLUMN}")
    if test_data[ID_COLUMN].isna().any() or test_data[ID_COLUMN].duplicated().any():
        raise ValueError("client_id doit être renseigné et unique dans le jeu test.")

    actual_features = set(test_data.columns).difference({ID_COLUMN})
    expected_feature_set = set(expected_features)
    if actual_features != expected_feature_set:
        raise ValueError(
            "Les variables du jeu test ne correspondent pas aux variables "
            f"d'entraînement. Manquantes: {sorted(expected_feature_set - actual_features)}; "
            f"supplémentaires: {sorted(actual_features - expected_feature_set)}"
        )

    return test_data[expected_features], test_data[ID_COLUMN]


def main() -> None:
    training_data = load_training_data()
    feature_columns = [
        column
        for column in training_data.columns
        if column not in {ID_COLUMN, TARGET}
    ]
    numeric_columns = [
        column for column in feature_columns if column not in CATEGORICAL_COLUMNS
    ]
    X_train = training_data[feature_columns]
    y_train = training_data[TARGET].astype("int8")

    class_counts = y_train.value_counts()
    positive_weight = float(class_counts[0] / class_counts[1])
    base_pipeline = build_pipeline(numeric_columns, positive_weight)
    cross_validation = StratifiedKFold(
        n_splits=5,
        shuffle=True,
        random_state=RANDOM_STATE,
    )
    final_model = CalibratedClassifierCV(
        estimator=base_pipeline,
        method="sigmoid",
        cv=cross_validation,
        ensemble=False,
    )
    final_model.fit(X_train, y_train)

    X_test, test_ids = load_test_data(feature_columns)
    probabilities = final_model.predict_proba(X_test)[:, 1]
    flagged = probabilities >= ALERT_THRESHOLD

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model": final_model,
            "alert_threshold": ALERT_THRESHOLD,
            "feature_columns": feature_columns,
            "categorical_columns": CATEGORICAL_COLUMNS,
            "positive_class": 1,
            "calibration_method": "sigmoid",
        },
        MODEL_PATH,
    )
    pd.DataFrame(
        {
            ID_COLUMN: test_ids,
            "fraud_probability": probabilities,
            "risk_score_100": (probabilities * 100).round(2),
            "flag_for_review": flagged,
        }
    ).to_csv(SCORES_PATH, index=False)

    summary = {
        "training_clients": int(len(y_train)),
        "training_positive_clients": int(y_train.sum()),
        "calibration": {
            "method": "sigmoid",
            "cross_validation_folds": 5,
            "ensemble": False,
        },
        "alert_threshold": ALERT_THRESHOLD,
        "threshold_source": {
            "validation_alert_capacity": MAX_ALERTS_PER_VALIDATION_BATCH,
            "selection": "F1 maximal parmi les seuils testes compatibles avec la capacite.",
        },
        "test_clients_scored": int(len(test_ids)),
        "test_alerts": int(flagged.sum()),
        "test_alert_rate": float(flagged.mean()),
        "probability_min": float(probabilities.min()),
        "probability_max": float(probabilities.max()),
        "test_labels_available": False,
        "evaluation_note": (
            "Le jeu test Kaggle ne contient pas target : ces predictions ne mesurent "
            "pas la performance du modele."
        ),
        "files": {
            "model": str(MODEL_PATH.relative_to(ROOT)),
            "scores": str(SCORES_PATH.relative_to(ROOT)),
            "validation_reference": str(
                (REPORT_DIR / "validation_metrics.json").relative_to(ROOT)
            ),
        },
        "versions": {
            "pandas": pd.__version__,
            "scikit_learn": sklearn.__version__,
        },
    }
    SUMMARY_PATH.write_text(
        json.dumps(summary, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Clients utilisés pour le modèle final: {len(y_train):,}")
    print(f"Clients du jeu test notés: {len(test_ids):,}")
    print(f"Seuil d'alerte: {ALERT_THRESHOLD:.2f}")
    print(f"Alertes générées sur le jeu test: {int(flagged.sum()):,}")
    print(f"Probabilités min/max: {probabilities.min():.4f}/{probabilities.max():.4f}")
    print(f"Modèle final enregistré: {MODEL_PATH}")
    print(f"Scores test enregistrés: {SCORES_PATH}")
    print(f"Résumé enregistré: {SUMMARY_PATH}")


if __name__ == "__main__":
    main()
