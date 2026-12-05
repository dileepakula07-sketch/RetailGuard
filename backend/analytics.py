
import os
import joblib
import numpy as np
import pandas as pd
from sqlalchemy import text

# ==========================================
# LOAD TRAINED MODELS
# ==========================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(BASE_DIR, "models")

customer_segmentation_model = joblib.load(
    os.path.join(MODEL_DIR, "customer_segmentation_model.pkl")
)

customer_segmentation_scaler = joblib.load(
    os.path.join(MODEL_DIR, "customer_segmentation_scaler.pkl")
)

customer_anomaly_model = joblib.load(
    os.path.join(MODEL_DIR, "customer_anomaly_model.pkl")
)

transaction_anomaly_model = joblib.load(
    os.path.join(MODEL_DIR, "transaction_anomaly_model.pkl")
)

print("RetailGuard analytics models loaded successfully!")


# ==========================================
# FEATURE DEFINITIONS
# ==========================================

SEGMENTATION_FEATURES = [
    "DaysSinceLastPurchase",
    "TotalOrders",
    "TotalSpend",
    "AverageOrderValue",
    "UniqueProducts",
    "PurchaseFrequency"
]

CUSTOMER_ANOMALY_FEATURES = [
    "TotalSpend",
    "TotalOrders",
    "TotalQuantity",
    "AverageOrderValue",
    "UniqueProducts",
    "DaysSinceLastPurchase"
]

TRANSACTION_ANOMALY_FEATURES = [
    "InvoiceRevenue",
    "TotalQuantity",
    "UniqueProducts",
    "LineItems",
    "AverageUnitPrice",
    "WeightedAverageUnitPrice"
]

CLUSTER_NAMES = {
    0: "Regular Customers",
    1: "Extreme High-Spending Customers",
    2: "Inactive Customers",
    3: "VIP Frequent Customers",
    4: "Ultra-Frequent Customers",
    5: "Loyal High-Value Customers",
    6: "One-Time / Low-Frequency Customers"
}


# ==========================================
# INPUT VALIDATION
# ==========================================

def prepare_features(data, feature_names):

    missing = [
        feature for feature in feature_names
        if feature not in data
    ]

    if missing:
        raise ValueError(
            f"Missing required features: {missing}"
        )

    values = []

    for feature in feature_names:
        value = float(data[feature])

        if not np.isfinite(value):
            raise ValueError(
                f"{feature} must be a finite number"
            )

        if value < 0:
            raise ValueError(
                f"{feature} cannot be negative"
            )

        values.append(value)

    return pd.DataFrame(
        [values],
        columns=feature_names
    )


# ==========================================
# 1. CUSTOMER SEGMENTATION
# ==========================================

def predict_customer_segment(data):

    features = prepare_features(
        data,
        SEGMENTATION_FEATURES
    )

    scaled_features = (
        customer_segmentation_scaler.transform(features)
    )

    cluster = int(
        customer_segmentation_model.predict(
            scaled_features
        )[0]
    )

    return {
        "Cluster": cluster,
        "CustomerSegment": CLUSTER_NAMES.get(
            cluster,
            "Unknown"
        )
    }


# ==========================================
# 2. CUSTOMER ANOMALY DETECTION
# ==========================================

def predict_customer_anomaly(data):

    features = prepare_features(
        data,
        CUSTOMER_ANOMALY_FEATURES
    )

    # Same log transformation used during training
    log_features = np.log1p(features)

    prediction = int(
        customer_anomaly_model.predict(
            log_features
        )[0]
    )

    anomaly_score = float(
        customer_anomaly_model.score_samples(
            log_features
        )[0]
    )

    decision_score = float(
        customer_anomaly_model.decision_function(
            log_features
        )[0]
    )

    return {
        "Prediction": prediction,
        "AnomalyStatus": (
            "Anomaly" if prediction == -1 else "Normal"
        ),
        "AnomalyScore": anomaly_score,
        "DecisionScore": decision_score
    }


# ==========================================
# 3. TRANSACTION ANOMALY DETECTION
# ==========================================

def predict_transaction_anomaly(data):

    features = prepare_features(
        data,
        TRANSACTION_ANOMALY_FEATURES
    )

    # Same log transformation used during training
    log_features = np.log1p(features)

    prediction = int(
        transaction_anomaly_model.predict(
            log_features
        )[0]
    )

    anomaly_score = float(
        transaction_anomaly_model.score_samples(
            log_features
        )[0]
    )

    decision_score = float(
        transaction_anomaly_model.decision_function(
            log_features
        )[0]
    )

    return {
        "Prediction": prediction,
        "AnomalyStatus": (
            "Anomaly" if prediction == -1 else "Normal"
        ),
        "AnomalyScore": anomaly_score,
        "DecisionScore": decision_score
    }


# ==========================================
# AUTOMATIC CUSTOMER FEATURE EXTRACTION
# ==========================================

def get_customer_features(db, customer_id):

    query = text("""
        WITH sales AS (
            SELECT
                o.CustomerID,
                o.InvoiceNo,
                o.InvoiceDate,
                oi.StockCode,
                oi.Quantity,
                oi.UnitPrice,
                oi.Revenue
            FROM orders o
            JOIN order_items oi
                ON o.OrderID = oi.OrderID
            WHERE o.OrderStatus = 'COMPLETED'
              AND oi.Quantity > 0
              AND oi.UnitPrice > 0
        ),
        reference AS (
            SELECT DATE_ADD(MAX(InvoiceDate), INTERVAL 1 DAY)
                AS ReferenceDate
            FROM sales
        )
        SELECT
            SUM(s.Revenue) AS TotalSpend,
            COUNT(DISTINCT s.InvoiceNo) AS TotalOrders,
            SUM(s.Quantity) AS TotalQuantity,
            SUM(s.Revenue) /
                NULLIF(COUNT(DISTINCT s.InvoiceNo), 0)
                AS AverageOrderValue,
            COUNT(DISTINCT s.StockCode) AS UniqueProducts,
            DATEDIFF(
                r.ReferenceDate,
                MAX(s.InvoiceDate)
            ) AS DaysSinceLastPurchase,
            DATEDIFF(
                MAX(s.InvoiceDate),
                MIN(s.InvoiceDate)
            ) AS CustomerLifetimeDays,
            COUNT(DISTINCT s.InvoiceNo) /
                (DATEDIFF(
                    MAX(s.InvoiceDate),
                    MIN(s.InvoiceDate)
                ) + 1) AS PurchaseFrequency
        FROM sales s
        CROSS JOIN reference r
        WHERE s.CustomerID = :customer_id
        GROUP BY s.CustomerID, r.ReferenceDate
    """)

    row = db.execute(
        query,
        {"customer_id": customer_id}
    ).mappings().first()

    if row is None:
        raise ValueError(
            "Customer has no completed positive-quantity sales"
        )

    features = dict(row)

    return {
        key: float(value or 0)
        for key, value in features.items()
    }


# ==========================================
# AUTOMATIC TRANSACTION FEATURE EXTRACTION
# ==========================================

def get_transaction_features(db, invoice_no):

    query = text("""
        SELECT
            SUM(oi.Revenue) AS InvoiceRevenue,
            SUM(oi.Quantity) AS TotalQuantity,
            COUNT(DISTINCT oi.StockCode) AS UniqueProducts,
            COUNT(*) AS LineItems,
            AVG(oi.UnitPrice) AS AverageUnitPrice,
            SUM(oi.Revenue) /
                NULLIF(SUM(oi.Quantity), 0)
                AS WeightedAverageUnitPrice
        FROM orders o
        JOIN order_items oi
            ON o.OrderID = oi.OrderID
        WHERE o.InvoiceNo = :invoice_no
          AND o.OrderStatus = 'COMPLETED'
          AND oi.Quantity > 0
          AND oi.UnitPrice > 0
        GROUP BY o.InvoiceNo
    """)

    row = db.execute(
        query,
        {"invoice_no": invoice_no}
    ).mappings().first()

    if row is None:
        raise ValueError(
            "Completed sales invoice not found"
        )

    return {
        key: float(value or 0)
        for key, value in row.items()
    }

# ==========================================
# CUSTOMER ANALYTICS DATASET
# Matches notebook sales_df and customer_df
# ==========================================

def get_all_customer_analytics(db):

    query = text("""
        SELECT
            o.CustomerID,
            o.InvoiceNo,
            o.InvoiceDate,
            oi.StockCode,
            oi.Quantity,
            oi.UnitPrice,
            oi.Revenue
        FROM orders o
        JOIN order_items oi
            ON o.OrderID = oi.OrderID
        WHERE o.CustomerID IS NOT NULL
          AND o.OrderStatus = 'COMPLETED'
          AND o.InvoiceNo NOT LIKE 'C%'
          AND oi.Quantity > 0
          AND oi.UnitPrice > 0
    """)

    rows = db.execute(query).mappings().all()

    if not rows:
        return pd.DataFrame()

    sales_df = pd.DataFrame(rows)

    sales_df["InvoiceDate"] = pd.to_datetime(
        sales_df["InvoiceDate"]
    )

    reference_date = (
        sales_df["InvoiceDate"].max()
        + pd.Timedelta(days=1)
    )

    customer_df = sales_df.groupby("CustomerID").agg(
        TotalSpend=("Revenue", "sum"),
        TotalOrders=("InvoiceNo", "nunique"),
        TotalQuantity=("Quantity", "sum"),
        UniqueProducts=("StockCode", "nunique"),
        FirstPurchaseDate=("InvoiceDate", "min"),
        LastPurchaseDate=("InvoiceDate", "max")
    ).reset_index()

    customer_df["AverageOrderValue"] = (
        customer_df["TotalSpend"]
        / customer_df["TotalOrders"]
    )

    customer_df["DaysSinceLastPurchase"] = (
        reference_date - customer_df["LastPurchaseDate"]
    ).dt.days

    customer_df["CustomerLifetimeDays"] = (
        customer_df["LastPurchaseDate"]
        - customer_df["FirstPurchaseDate"]
    ).dt.days

    customer_df["PurchaseFrequency"] = (
        customer_df["TotalOrders"]
        / (customer_df["CustomerLifetimeDays"] + 1)
    )

    return customer_df


# ==========================================
# RFM ANALYSIS
# ==========================================

def calculate_rfm_analysis(db):

    customer_df = get_all_customer_analytics(db)

    if customer_df.empty:
        return customer_df

    rfm_df = customer_df[
        [
            "CustomerID",
            "DaysSinceLastPurchase",
            "TotalOrders",
            "TotalSpend"
        ]
    ].copy()

    rfm_df = rfm_df.rename(columns={
        "DaysSinceLastPurchase": "Recency",
        "TotalOrders": "Frequency",
        "TotalSpend": "Monetary"
    })

    rfm_df = rfm_df.dropna()

    rfm_df["RecencyRank"] = rfm_df["Recency"].rank(
        method="first"
    )

    rfm_df["FrequencyRank"] = rfm_df["Frequency"].rank(
        method="first"
    )

    rfm_df["MonetaryRank"] = rfm_df["Monetary"].rank(
        method="first"
    )

    rfm_df["R_Score"] = pd.qcut(
        rfm_df["RecencyRank"],
        5,
        labels=[5, 4, 3, 2, 1]
    ).astype(int)

    rfm_df["F_Score"] = pd.qcut(
        rfm_df["FrequencyRank"],
        5,
        labels=[1, 2, 3, 4, 5]
    ).astype(int)

    rfm_df["M_Score"] = pd.qcut(
        rfm_df["MonetaryRank"],
        5,
        labels=[1, 2, 3, 4, 5]
    ).astype(int)

    rfm_df["RFM_Score"] = (
        rfm_df["R_Score"].astype(str)
        + rfm_df["F_Score"].astype(str)
        + rfm_df["M_Score"].astype(str)
    )

    rfm_df["RFM_TotalScore"] = (
        rfm_df["R_Score"]
        + rfm_df["F_Score"]
        + rfm_df["M_Score"]
    )

    def assign_rfm_segment(row):

        r = row["R_Score"]
        f = row["F_Score"]
        m = row["M_Score"]

        if r >= 4 and f >= 4 and m >= 4:
            return "Champions"
        elif r >= 3 and f >= 4:
            return "Loyal Customers"
        elif r >= 4 and f >= 2:
            return "Potential Loyalists"
        elif r >= 4 and f == 1:
            return "Recent Customers"
        elif r <= 2 and f >= 4 and m >= 4:
            return "At Risk - High Value"
        elif r <= 2 and f >= 3:
            return "At Risk"
        elif r <= 2 and f <= 2:
            return "Lost Customers"
        elif f >= 3 and m >= 3:
            return "Potential High Value"
        else:
            return "Other Customers"

    rfm_df["RFM_Segment"] = rfm_df.apply(
        assign_rfm_segment,
        axis=1
    )

    return rfm_df


# ==========================================
# CUSTOMER INACTIVITY ANALYSIS
# ==========================================

def calculate_customer_inactivity(db):

    customer_df = get_all_customer_analytics(db)

    if customer_df.empty:
        return customer_df

    customer_df["InactivityStatus"] = np.select(
        [
            customer_df["DaysSinceLastPurchase"] <= 30,
            customer_df["DaysSinceLastPurchase"].between(31, 90),
            customer_df["DaysSinceLastPurchase"].between(91, 180),
            customer_df["DaysSinceLastPurchase"] > 180
        ],
        [
            "Active",
            "At Risk",
            "Inactive",
            "Dormant"
        ],
        default="Unknown"
    )

    return customer_df


# ==========================================
# CUSTOMER LIFETIME VALUE ANALYSIS
# ==========================================


def calculate_customer_clv(db):

    customer_df = get_all_customer_analytics(db)

    if customer_df.empty:
        return customer_df

    clv_df = customer_df[
        [
            "CustomerID",
            "TotalSpend",
            "TotalOrders",
            "AverageOrderValue",
            "CustomerLifetimeDays"
        ]
    ].copy()

    clv_df = clv_df.rename(columns={
        "TotalSpend": "HistoricalCLV"
    })

    # Convert MySQL Decimal values into numeric floats
    numeric_columns = [
        "HistoricalCLV",
        "TotalOrders",
        "AverageOrderValue",
        "CustomerLifetimeDays"
    ]

    for column in numeric_columns:
        clv_df[column] = pd.to_numeric(
            clv_df[column],
            errors="coerce"
        ).astype(float)

    # Remove invalid historical values
    clv_df = clv_df.dropna(subset=["HistoricalCLV"])

    if clv_df.empty:
        return clv_df

    # Assign historical customer value tiers
    clv_df["CLVSegment"] = pd.qcut(
        clv_df["HistoricalCLV"],
        q=4,
        labels=["Low Value", "Medium Value", "High Value", "VIP"],
        duplicates="drop"
    )

    return clv_df


# ==========================================
# OVERALL CUSTOMER SEGMENTATION ANALYSIS
# ==========================================

def calculate_customer_segmentation(db):

    customer_df = get_all_customer_analytics(db)

    if customer_df.empty:
        return pd.DataFrame()

    # Use exactly the same features used during model training
    features = customer_df[SEGMENTATION_FEATURES].copy()

    # Convert all features to numeric values
    features = features.apply(pd.to_numeric, errors="coerce")

    # Remove invalid rows
    valid_rows = (
        features.notna().all(axis=1)
        & np.isfinite(features).all(axis=1)
        & (features >= 0).all(axis=1)
    )

    customer_df = customer_df.loc[valid_rows].copy()
    features = features.loc[valid_rows]

    if features.empty:
        return pd.DataFrame()

    # Apply the existing trained scaler
    scaled_features = customer_segmentation_scaler.transform(
        features[SEGMENTATION_FEATURES]
    )

    # Predict clusters using the existing K-Means model
    customer_df["Cluster"] = (
        customer_segmentation_model.predict(scaled_features)
    )

    # Convert cluster numbers into readable segment names
    customer_df["CustomerSegment"] = (
        customer_df["Cluster"].map(CLUSTER_NAMES)
    )

    return customer_df
