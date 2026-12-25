from pathlib import Path
import pandas as pd

data_dir = Path("ml/data/raw/steg")

for filename in [
    "client_train.csv",
    "client_test.csv",
    "invoice_train.csv",
    "invoice_test.csv",
]:
    path = data_dir / filename

    if not path.exists():
        print(f"\nABSENT: {path}")
        continue

    sample = pd.read_csv(path, nrows=5)
    print(f"\n--- {filename} ---")
    print("Colonnes:", sample.columns.tolist())
    print("Types:", sample.dtypes.astype(str).to_dict())
    print(sample.head(2).to_string(index=False))