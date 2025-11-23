from typing import Dict, Any
import pandas as pd

def analyze_dataset(path: str) -> Dict[str, Any]:
    """
    Read a CSV and return a lightweight EDA summary that Q can use.
    """
    df = pd.read_csv(path)

    rows, cols = df.shape
    columns = list(df.columns)

    # basic numeric stats
    numeric = df.select_dtypes(include="number")
    numeric_summary = numeric.describe().to_dict() if not numeric.empty else {}

    # simple department guess based on columns
    lower_cols = [c.lower() for c in columns]
    joined = " ".join(lower_cols)

    department = "general"
    if any(k in joined for k in ["revenue", "sale", "gmv", "order", "amount", "price"]):
        department = "sales"
    if any(k in joined for k in ["campaign", "click", "impression", "cpc", "ctr", "ad", "utm"]):
        department = "marketing"
    if any(k in joined for k in ["ticket", "delay", "shipment", "warehouse", "inventory"]):
        department = "operations"

    return {
        "rows": rows,
        "columns": cols,
        "column_names": columns,
        "numeric_summary": numeric_summary,
        "department": department,
    }
