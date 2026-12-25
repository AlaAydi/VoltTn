from collections import defaultdict
from datetime import datetime
from functools import lru_cache
from pathlib import Path

import joblib
import pandas as pd
from django.conf import settings

from .models import Invoice, Reading

FEATURE_COLUMNS = [
    "period_count",
    "meter_count",
    "period_months_mean",
    "period_months_max",
    "total_consumption_sum",
    "total_consumption_mean",
    "total_consumption_std",
    "total_consumption_max",
    "history_span_days",
]
MIN_HISTORY_PERIODS = 6
MIN_HISTORY_DAYS = 180
SECONDS_PER_MONTH = 30.4375 * 24 * 60 * 60


class AnomalyModelUnavailable(Exception):
    pass


def _invoice_features(invoices: list[Invoice]) -> dict[str, float]:
    consumptions = [float(invoice.consumption_kwh) for invoice in invoices]
    starts = [invoice.period_start for invoice in invoices]
    ends = [invoice.period_end for invoice in invoices]
    period_months = [
        max(0.0, (invoice.period_end - invoice.period_start).days / 30.4375)
        for invoice in invoices
    ]
    return _aggregate_features(
        consumptions,
        len({invoice.meter_id for invoice in invoices}),
        period_months,
        (max(ends) - min(starts)).days if starts else 0,
    )


def _reading_features(readings: list[Reading]) -> dict[str, float]:
    consumptions = [float(reading.consumption_kwh) for reading in readings]
    dates_by_meter: dict[int, list[datetime]] = defaultdict(list)
    for reading in readings:
        dates_by_meter[reading.meter_id].append(reading.recorded_at)

    period_months = []
    for meter_dates in dates_by_meter.values():
        ordered_dates = sorted(meter_dates)
        period_months.extend(
            (later - earlier).total_seconds() / SECONDS_PER_MONTH
            for earlier, later in zip(ordered_dates, ordered_dates[1:])
        )

    ordered_readings = sorted(readings, key=lambda reading: reading.recorded_at)
    history_span_days = (
        (ordered_readings[-1].recorded_at - ordered_readings[0].recorded_at).days
        if ordered_readings
        else 0
    )
    return _aggregate_features(
        consumptions,
        len(dates_by_meter),
        period_months,
        history_span_days,
    )


def _aggregate_features(
    consumptions: list[float],
    meter_count: int,
    period_months: list[float],
    history_span_days: int,
) -> dict[str, float]:
    period_count = len(consumptions)
    mean_consumption = sum(consumptions) / period_count if period_count else 0.0
    variance = (
        sum((value - mean_consumption) ** 2 for value in consumptions)
        / (period_count - 1)
        if period_count > 1
        else 0.0
    )
    return {
        "period_count": float(period_count),
        "meter_count": float(meter_count),
        "period_months_mean": (
            sum(period_months) / len(period_months) if period_months else 0.0
        ),
        "period_months_max": max(period_months, default=0.0),
        "total_consumption_sum": sum(consumptions),
        "total_consumption_mean": mean_consumption,
        "total_consumption_std": variance**0.5,
        "total_consumption_max": max(consumptions, default=0.0),
        "history_span_days": float(history_span_days),
    }


def _get_user_features(user_id: str) -> dict[str, float]:
    invoices = list(
        Invoice.objects.filter(
            owner_id=user_id,
            meter__owner_id=user_id,
            consumption_kwh__gte=0,
        )
        .select_related("meter")
        .order_by("period_start")
    )
    readings = list(
        Reading.objects.filter(
            meter__owner_id=user_id,
            status="VALIDE",
            consumption_kwh__gte=0,
        )
        .select_related("meter")
        .order_by("recorded_at")
    )
    candidates = []
    if invoices:
        candidates.append(_invoice_features(invoices))
    if readings:
        candidates.append(_reading_features(readings))
    return max(
        candidates,
        key=lambda features: (
            features["period_count"] >= MIN_HISTORY_PERIODS
            and features["history_span_days"] >= MIN_HISTORY_DAYS,
            features["period_count"],
            features["history_span_days"],
        ),
        default=_aggregate_features([], 0, [], 0),
    )


@lru_cache(maxsize=1)
def _load_model_bundle() -> dict:
    model_path = Path(settings.ANOMALY_MODEL_PATH)
    try:
        bundle = joblib.load(model_path)
    except FileNotFoundError as exc:
        raise AnomalyModelUnavailable(
            "Le modèle expérimental est indisponible. Entraînez et montez l’artefact indiqué dans la documentation."
        ) from exc

    if (
        not isinstance(bundle, dict)
        or bundle.get("feature_columns") != FEATURE_COLUMNS
        or not callable(getattr(bundle.get("model"), "predict_proba", None))
    ):
        raise AnomalyModelUnavailable("L’artefact du modèle est invalide ou incompatible.")
    return bundle


def score_personal_anomaly(user_id: str) -> dict:
    features = _get_user_features(user_id)
    if (
        features["period_count"] < MIN_HISTORY_PERIODS
        or features["history_span_days"] < MIN_HISTORY_DAYS
    ):
        return {
            "status": "insufficient_data",
            "risk_score_100": None,
            "observed_periods": int(features["period_count"]),
            "required_periods": MIN_HISTORY_PERIODS,
            "history_span_days": int(features["history_span_days"]),
            "required_history_days": MIN_HISTORY_DAYS,
        }

    bundle = _load_model_bundle()
    model = bundle["model"]
    model_input = pd.DataFrame(
        [{column: features[column] for column in FEATURE_COLUMNS}],
        columns=FEATURE_COLUMNS,
    )
    probability = float(model.predict_proba(model_input)[0][1])
    if not 0.0 <= probability <= 1.0:
        raise AnomalyModelUnavailable("Le modèle a retourné un score hors limites.")

    return {
        "status": "scored",
        "risk_score_100": round(probability * 100, 2),
        "observed_periods": int(features["period_count"]),
        "required_periods": MIN_HISTORY_PERIODS,
        "history_span_days": int(features["history_span_days"]),
        "required_history_days": MIN_HISTORY_DAYS,
    }
