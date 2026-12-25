from pathlib import Path

import pandas as pd
from pandas import Series


ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "ml" / "data" / "raw" / "steg"
PROCESSED_DIR = ROOT / "ml" / "data" / "processed"

CLIENT_COLUMNS = ["disrict", "client_id", "client_catg", "region", "creation_date"]
CONSUMPTION_COLUMNS = [
    "consommation_level_1",
    "consommation_level_2",
    "consommation_level_3",
    "consommation_level_4",
]
INVOICE_COLUMNS = [
    "client_id",
    "invoice_date",
    "counter_number",
    "counter_statue",
    "tarif_type",
    "counter_code",
    "reading_remarque",
    "counter_coefficient",
    "months_number",
    "counter_type",
    *CONSUMPTION_COLUMNS,
]
CATEGORICAL_INVOICE_COLUMNS = [
    "counter_statue",
    "tarif_type",
    "counter_code",
    "reading_remarque",
    "counter_type",
]
NUMERIC_INVOICE_COLUMNS = [
    *CONSUMPTION_COLUMNS,
    "counter_coefficient",
    "months_number",
]


def _most_frequent_value(values: Series) -> str:
    modes = values.mode(dropna=True)
    if modes.empty:
        return "__MISSING__"
    return str(modes.iloc[0])


def _load_clients(path: Path, require_target: bool) -> pd.DataFrame:
    if not path.is_file():
        raise FileNotFoundError(f"Fichier client introuvable : {path}")

    clients = pd.read_csv(
        path,
        dtype={"client_id": "string"},
    )
    expected_columns = set(CLIENT_COLUMNS)
    if require_target:
        expected_columns.add("target")
    missing_columns = expected_columns.difference(clients.columns)
    if missing_columns:
        raise ValueError(f"Colonnes client manquantes dans {path.name} : {sorted(missing_columns)}")
    if clients["client_id"].isna().any() or clients["client_id"].duplicated().any():
        raise ValueError(f"client_id doit être renseigné et unique dans {path.name}")

    if require_target:
        if clients["target"].isna().any() or not set(clients["target"].unique()).issubset({0, 1, 0.0, 1.0}):
            raise ValueError("La colonne target doit contenir uniquement les labels 0 et 1.")
        clients["target"] = clients["target"].astype("int8")

    clients = clients.rename(columns={"disrict": "district"})
    creation_date = pd.to_datetime(clients.pop("creation_date"), dayfirst=True, errors="coerce")
    invalid_dates = int(creation_date.isna().sum())
    if invalid_dates:
        raise ValueError(f"{invalid_dates} dates de création invalides dans {path.name}")

    clients["client_creation_year"] = creation_date.dt.year.astype("int16")
    clients["client_creation_month"] = creation_date.dt.month.astype("int8")
    for column in ["district", "client_catg", "region"]:
        clients[column] = clients[column].astype("string")

    return clients


def _build_invoice_features(path: Path, clients: pd.DataFrame) -> pd.DataFrame:
    if not path.is_file():
        raise FileNotFoundError(f"Fichier de factures introuvable : {path}")

    invoices = pd.read_csv(
        path,
        usecols=INVOICE_COLUMNS,
        dtype={
            "client_id": "string",
            "counter_statue": "string",
            "counter_type": "string",
            "tarif_type": "string",
            "counter_code": "string",
            "reading_remarque": "string",
        },
    )
    if invoices["client_id"].isna().any():
        raise ValueError(f"Des factures n'ont pas de client_id dans {path.name}")

    unknown_clients = set(invoices["client_id"].unique()).difference(clients["client_id"])
    if unknown_clients:
        raise ValueError(
            f"{len(unknown_clients)} client_id de {path.name} sont absents du fichier client associé."
        )

    invoice_date = pd.to_datetime(invoices["invoice_date"], errors="coerce")
    invalid_dates = int(invoice_date.isna().sum())
    if invalid_dates:
        raise ValueError(f"{invalid_dates} dates de facture invalides dans {path.name}")
    invoices["invoice_date"] = invoice_date

    for column in NUMERIC_INVOICE_COLUMNS:
        invoices[column] = pd.to_numeric(invoices[column], errors="coerce")
        if invoices[column].isna().any():
            raise ValueError(f"Valeurs numériques invalides dans {column} de {path.name}")

    for column in CATEGORICAL_INVOICE_COLUMNS:
        invoices[column] = invoices[column].fillna("__MISSING__").astype("string")

    invoices["total_consumption"] = invoices[CONSUMPTION_COLUMNS].sum(axis=1)

    aggregations = {
        "invoice_count": ("invoice_date", "size"),
        "counter_count": ("counter_number", "nunique"),
        "invoice_date_min": ("invoice_date", "min"),
        "invoice_date_max": ("invoice_date", "max"),
        "months_number_mean": ("months_number", "mean"),
        "months_number_max": ("months_number", "max"),
        "counter_coefficient_mean": ("counter_coefficient", "mean"),
        "counter_coefficient_max": ("counter_coefficient", "max"),
        "total_consumption_sum": ("total_consumption", "sum"),
        "total_consumption_mean": ("total_consumption", "mean"),
        "total_consumption_std": ("total_consumption", "std"),
        "total_consumption_max": ("total_consumption", "max"),
    }

    for column in CONSUMPTION_COLUMNS:
        aggregations[f"{column}_sum"] = (column, "sum")
        aggregations[f"{column}_mean"] = (column, "mean")

    for column in CATEGORICAL_INVOICE_COLUMNS:
        aggregations[f"{column}_mode"] = (column, _most_frequent_value)
        aggregations[f"{column}_unique_count"] = (column, "nunique")

    features = (
        invoices.groupby("client_id", sort=False)
        .agg(**aggregations)
        .reset_index()
    )
    features["invoice_span_days"] = (
        features.pop("invoice_date_max") - features.pop("invoice_date_min")
    ).dt.days
    features["total_consumption_std"] = features["total_consumption_std"].fillna(0)

    return features


def prepare_split(client_filename: str, invoice_filename: str, require_target: bool) -> pd.DataFrame:
    clients = _load_clients(RAW_DIR / client_filename, require_target)
    invoice_features = _build_invoice_features(RAW_DIR / invoice_filename, clients)

    prepared = clients.merge(
        invoice_features,
        on="client_id",
        how="left",
        validate="one_to_one",
        indicator=True,
    )
    clients_without_invoices = int(prepared["_merge"].ne("both").sum())
    prepared = prepared.drop(columns="_merge")
    if clients_without_invoices:
        raise ValueError(
            f"{clients_without_invoices} clients de {client_filename} n'ont aucune facture."
        )
    if prepared["invoice_count"].isna().any():
        raise ValueError(f"L'agrégation des factures a produit des valeurs manquantes pour {client_filename}.")

    return prepared


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    for client_filename, invoice_filename, output_filename, require_target in [
        ("client_train.csv", "invoice_train.csv", "client_train_features.csv", True),
        ("client_test.csv", "invoice_test.csv", "client_test_features.csv", False),
    ]:
        prepared = prepare_split(client_filename, invoice_filename, require_target)
        output_path = PROCESSED_DIR / output_filename
        prepared.to_csv(output_path, index=False)
        print(
            f"{output_filename}: {len(prepared):,} clients, "
            f"{len(prepared.columns)} colonnes, enregistré dans {output_path}"
        )
        if require_target:
            print("Répartition target:", prepared["target"].value_counts().sort_index().to_dict())


if __name__ == "__main__":
    main()
