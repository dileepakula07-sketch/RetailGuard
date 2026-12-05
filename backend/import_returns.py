
from pathlib import Path

import pandas as pd
from sqlalchemy import text

from database import engine


# ==========================================
# FILE PATH
# ==========================================

CSV_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "analytics"
    / "Return_Data.csv"
)


# ==========================================
# LOAD RETURN DATA
# ==========================================

def import_returns():

    print("Loading return dataset...")

    if not CSV_PATH.exists():
        raise FileNotFoundError(f"CSV not found: {CSV_PATH}")

    df = pd.read_csv(
        CSV_PATH,
        dtype={
            "InvoiceNo": "string",
            "StockCode": "string"
        }
    )

    required_columns = [
        "InvoiceNo",
        "StockCode",
        "Quantity",
        "InvoiceDate",
        "UnitPrice",
        "CustomerID",
        "Description"
    ]

    missing = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing:
        raise ValueError(f"Missing CSV columns: {missing}")

    print("Total CSV rows:", len(df))

    # Keep negative-quantity transactions only.
    # These are return-like records, not independently
    # verified customer return claims.
    df["Quantity"] = pd.to_numeric(
        df["Quantity"], errors="coerce"
    )

    df = df[df["Quantity"] < 0].copy()

    print("Return-like rows:", len(df))

    if df.empty:
        print("No negative-quantity records found.")
        return

    # Convert quantity to a positive returned quantity.
    df["ReturnQuantity"] = df["Quantity"].abs().astype(int)

    df["ReturnDate"] = pd.to_datetime(
        df["InvoiceDate"], errors="coerce"
    )

    df["UnitPrice"] = pd.to_numeric(
        df["UnitPrice"], errors="coerce"
    )

    df["CustomerID"] = pd.to_numeric(
        df["CustomerID"], errors="coerce"
    )

    # Clean text fields.
    df["InvoiceNo"] = df["InvoiceNo"].str.strip()
    df["StockCode"] = df["StockCode"].str.strip()

    df = df.dropna(
        subset=["InvoiceNo", "StockCode", "ReturnQuantity"]
    )

    # ==========================================
    # CHECK EXISTING PRODUCTS AND CUSTOMERS
    # ==========================================

    with engine.connect() as connection:

        product_codes = set(
            connection.execute(
                text("SELECT StockCode FROM products")
            ).scalars().all()
        )

        customer_ids = set(
            connection.execute(
                text("SELECT CustomerID FROM customers")
            ).scalars().all()
        )

    records = []

    for _, row in df.iterrows():

        stock_code = str(row["StockCode"]).strip()
        invoice_no = str(row["InvoiceNo"]).strip()

        customer_id = None

        if pd.notna(row["CustomerID"]):
            candidate = int(row["CustomerID"])

            if candidate in customer_ids:
                customer_id = candidate

        return_date = row["ReturnDate"]

        if pd.isna(return_date):
            return_date = None
        else:
            return_date = return_date.to_pydatetime()

        description = row["Description"]

        if pd.isna(description):
            description = None
        else:
            description = str(description)[:255]

        unit_price = row["UnitPrice"]

        if pd.isna(unit_price):
            unit_price = None
        else:
            unit_price = float(unit_price)

        records.append({
            "InvoiceNo": invoice_no,
            "StockCode": stock_code,
            "Description": description,
            "ReturnDate": return_date,
            "ReturnQuantity": int(row["ReturnQuantity"]),
            "UnitPrice": unit_price,
            "CustomerID": customer_id,
            "MatchingStatus": (
                "MATCHED_PRODUCT"
                if stock_code in product_codes
                else "UNMATCHED_PRODUCT"
            )
        })

    # ==========================================
    # IMPORT INTO MYSQL
    # ==========================================

    insert_query = text("""
        INSERT IGNORE INTO return_events (
            InvoiceNo,
            StockCode,
            Description,
            ReturnDate,
            ReturnQuantity,
            UnitPrice,
            CustomerID,
            MatchingStatus
        )
        VALUES (
            :InvoiceNo,
            :StockCode,
            :Description,
            :ReturnDate,
            :ReturnQuantity,
            :UnitPrice,
            :CustomerID,
            :MatchingStatus
        )
    """)

    print("Importing records into MySQL...")

    with engine.begin() as connection:

        result = connection.execute(
            insert_query,
            records
        )

        inserted = result.rowcount

        total = connection.execute(
            text("SELECT COUNT(*) FROM return_events")
        ).scalar_one()

        matched = connection.execute(
            text("""
                SELECT COUNT(*)
                FROM return_events
                WHERE MatchingStatus = 'MATCHED_PRODUCT'
            """)
        ).scalar_one()

        unmatched = connection.execute(
            text("""
                SELECT COUNT(*)
                FROM return_events
                WHERE MatchingStatus = 'UNMATCHED_PRODUCT'
            """)
        ).scalar_one()

    print("\n========== IMPORT REPORT ==========")
    print("Rows processed:", len(records))
    print("New rows inserted:", inserted)
    print("Total return events in database:", total)
    print("Product matched:", matched)
    print("Product unmatched:", unmatched)
    print("===================================")


if __name__ == "__main__":
    import_returns()
