import json
from datetime import date
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text


from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi import Depends, HTTPException
from database import get_db
from analytics import (
    get_customer_features,
    get_transaction_features,
    predict_customer_segment,
    predict_customer_anomaly,
    predict_transaction_anomaly,
    calculate_rfm_analysis,
    calculate_customer_inactivity,
    calculate_customer_clv,
    calculate_customer_segmentation
)
app = FastAPI(
    title="RetailGuard Analytics API",
    description="Backend API for RetailGuard Analytics",
    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
  allow_origins=[
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "https://retailguard-frontend.vercel.app"
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {
        "message": "Welcome to RetailGuard Analytics API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


@app.get("/db-test")
def database_test(db: Session = Depends(get_db)):
    result = db.execute(text("SELECT DATABASE()"))
    database_name = result.scalar()

    return {
        "status": "connected",
        "database": database_name
    }

@app.get("/customers/{customer_id}")
def get_customer(customer_id: int, db: Session = Depends(get_db)):

    query = text("""
        SELECT CustomerID, CreatedAt
        FROM customers
        WHERE CustomerID = :customer_id
    """)

    result = db.execute(
        query,
        {"customer_id": customer_id}
    ).fetchone()

    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    return {
        "CustomerID": result.CustomerID,
        "CreatedAt": result.CreatedAt
    }

@app.get("/customers/{customer_id}/orders")
def get_customer_orders(customer_id: int, db: Session = Depends(get_db)):

    query = text("""
        SELECT
            o.InvoiceNo,
            o.InvoiceDate,
            o.Country,
            o.OrderStatus,
            COALESCE(SUM(oi.Revenue), 0) AS TotalRevenue
        FROM orders o
        LEFT JOIN order_items oi
            ON o.OrderID = oi.OrderID
        WHERE o.CustomerID = :customer_id
        GROUP BY
            o.OrderID,
            o.InvoiceNo,
            o.InvoiceDate,
            o.Country,
            o.OrderStatus
        ORDER BY o.InvoiceDate DESC
    """)

    result = db.execute(
        query,
        {"customer_id": customer_id}
    ).fetchall()

    return {
        "CustomerID": customer_id,
        "TotalOrders": len(result),
        "Orders": [
            {
                "InvoiceNo": row.InvoiceNo,
                "InvoiceDate": row.InvoiceDate,
                "Country": row.Country,
                "OrderStatus": row.OrderStatus,
                "TotalRevenue": float(row.TotalRevenue)
            }
            for row in result
        ]
    }


@app.get("/customers/{customer_id}/orders/{invoice_no}/items")
def customer_order_items(
    customer_id: int,
    invoice_no: str,
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            o.InvoiceNo,
            o.InvoiceDate,
            oi.StockCode,
            p.Description,
            oi.Quantity,
            oi.UnitPrice,
            oi.Revenue
        FROM orders o
        JOIN order_items oi
            ON o.OrderID = oi.OrderID
        LEFT JOIN products p
            ON oi.StockCode = p.StockCode
        WHERE o.CustomerID = :customer_id
          AND o.InvoiceNo = :invoice_no
        ORDER BY oi.LineItemID
    """)

    result = db.execute(query, {
        "customer_id": customer_id,
        "invoice_no": invoice_no
    }).mappings().all()

    return {
        "CustomerID": customer_id,
        "InvoiceNo": invoice_no,
        "TotalItems": len(result),
        "Items": [dict(row) for row in result]
    }

# ==========================================
# PRODUCT APIs
# ==========================================

@app.get("/products/{stock_code}")
def get_product(stock_code: str, db: Session = Depends(get_db)):

    query = text("""
        SELECT StockCode, Description
        FROM products
        WHERE StockCode = :stock_code
    """)

    result = db.execute(
        query,
        {"stock_code": stock_code}
    ).fetchone()

    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return {
        "StockCode": result.StockCode,
        "Description": result.Description
    }


@app.get("/products/search/{keyword}")
def search_products(keyword: str, db: Session = Depends(get_db)):

    query = text("""
        SELECT StockCode, Description
        FROM products
        WHERE Description LIKE :keyword
        LIMIT 50
    """)

    result = db.execute(
        query,
        {"keyword": f"%{keyword}%"}
    ).fetchall()

    return {
        "keyword": keyword,
        "count": len(result),
        "products": [
            {
                "StockCode": row.StockCode,
                "Description": row.Description
            }
            for row in result
        ]
    }


# ==========================================
# BUSINESS OVERVIEW APIs
# ==========================================

@app.get("/analytics/overview")
def business_overview(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            COUNT(DISTINCT CustomerID) AS TotalCustomers,
            COUNT(DISTINCT StockCode) AS TotalProducts,
            COUNT(DISTINCT InvoiceNo) AS TotalOrders,
            SUM(Revenue) AS TotalRevenue
        FROM orders o
        JOIN order_items oi
            ON o.OrderID = oi.OrderID
    """)

    result = db.execute(query).fetchone()

    return {
        "TotalCustomers": result.TotalCustomers,
        "TotalProducts": result.TotalProducts,
        "TotalOrders": result.TotalOrders,
        "TotalRevenue": float(result.TotalRevenue or 0)
    }


@app.get("/analytics/revenue")
def revenue_summary(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            SUM(CASE
                WHEN OrderStatus = 'COMPLETED'
                THEN Revenue ELSE 0
            END) AS CompletedRevenue,

            SUM(CASE
                WHEN OrderStatus = 'CANCELLED'
                THEN Revenue ELSE 0
            END) AS CancelledRevenue,

            SUM(Revenue) AS NetRevenue
        FROM orders o
        JOIN order_items oi
            ON o.OrderID = oi.OrderID
    """)

    result = db.execute(query).fetchone()

    return {
        "CompletedRevenue": float(result.CompletedRevenue or 0),
        "CancelledRevenue": float(result.CancelledRevenue or 0),
        "NetRevenue": float(result.NetRevenue or 0)
    }


@app.get("/analytics/sales")
def sales_summary(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            COUNT(DISTINCT InvoiceNo) AS TotalInvoices,
            SUM(Quantity) AS TotalQuantitySold,
            AVG(UnitPrice) AS AverageUnitPrice
        FROM orders o
        JOIN order_items oi
            ON o.OrderID = oi.OrderID
        WHERE OrderStatus = 'COMPLETED'
    """)

    result = db.execute(query).fetchone()

    return {
        "TotalInvoices": result.TotalInvoices,
        "TotalQuantitySold": int(result.TotalQuantitySold or 0),
        "AverageUnitPrice": float(result.AverageUnitPrice or 0)
    }


# ==========================================
# PRODUCT INTELLIGENCE APIs
# ==========================================

@app.get("/analytics/top-products")
def top_products(
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            oi.StockCode,
            p.Description,
            SUM(oi.Quantity) AS TotalQuantitySold,
            SUM(oi.Revenue) AS TotalRevenue
        FROM order_items oi
        JOIN orders o ON oi.OrderID = o.OrderID
        JOIN products p ON oi.StockCode = p.StockCode
        WHERE o.OrderStatus = 'COMPLETED'
        GROUP BY oi.StockCode, p.Description
        ORDER BY TotalRevenue DESC
        LIMIT :limit
    """)

    result = db.execute(query, {"limit": limit}).fetchall()

    return {
        "count": len(result),
        "top_products": [
            {
                "StockCode": row.StockCode,
                "Description": row.Description,
                "TotalQuantitySold": int(row.TotalQuantitySold or 0),
                "TotalRevenue": float(row.TotalRevenue or 0)
            }
            for row in result
        ]
    }



@app.get("/products/{stock_code}/performance")
def product_performance(
    stock_code: str,
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            p.StockCode,
            p.Description,

            COALESCE(SUM(
                CASE
                    WHEN o.OrderStatus = 'COMPLETED'
                    THEN oi.Quantity
                    ELSE 0
                END
            ), 0) AS TotalQuantitySold,

            COALESCE(SUM(
                CASE
                    WHEN o.OrderStatus = 'COMPLETED'
                    THEN oi.Revenue
                    ELSE 0
                END
            ), 0) AS TotalRevenue,

            COUNT(DISTINCT CASE
                WHEN o.OrderStatus = 'COMPLETED'
                THEN o.OrderID
            END) AS TotalOrders

        FROM products p

        LEFT JOIN order_items oi
            ON p.StockCode = oi.StockCode
            AND oi.Quantity > 0

        LEFT JOIN orders o
            ON oi.OrderID = o.OrderID

        WHERE p.StockCode = :stock_code

        GROUP BY
            p.StockCode,
            p.Description
    """)

    row = db.execute(
        query,
        {"stock_code": stock_code}
    ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return {
        "StockCode": row.StockCode,
        "Description": row.Description,
        "TotalQuantitySold": int(row.TotalQuantitySold),
        "TotalRevenue": float(row.TotalRevenue),
        "TotalOrders": int(row.TotalOrders)
    }


# ==========================================
# SALES TREND APIs
# ==========================================

@app.get("/analytics/monthly-sales")
def monthly_sales(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            DATE_FORMAT(o.InvoiceDate, '%Y-%m') AS YearMonth,
            SUM(oi.Revenue) AS Revenue,
            SUM(oi.Quantity) AS TotalQuantity,
            COUNT(DISTINCT o.InvoiceNo) AS TotalOrders
        FROM orders o
        JOIN order_items oi ON o.OrderID = oi.OrderID
        WHERE o.OrderStatus = 'COMPLETED'
        GROUP BY DATE_FORMAT(o.InvoiceDate, '%Y-%m')
        ORDER BY YearMonth
    """)

    result = db.execute(query).fetchall()

    return {
        "monthly_sales": [
            {
                "YearMonth": row.YearMonth,
                "Revenue": float(row.Revenue or 0),
                "TotalQuantity": int(row.TotalQuantity or 0),
                "TotalOrders": int(row.TotalOrders or 0)
            }
            for row in result
        ]
    }


# ==========================================
# GEOGRAPHIC SALES API
# ==========================================

@app.get("/analytics/country-sales")
def country_sales(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            o.Country,
            SUM(oi.Revenue) AS TotalRevenue,
            COUNT(DISTINCT o.InvoiceNo) AS TotalOrders,
            COUNT(DISTINCT o.CustomerID) AS TotalCustomers
        FROM orders o
        JOIN order_items oi ON o.OrderID = oi.OrderID
        WHERE o.OrderStatus = 'COMPLETED'
        GROUP BY o.Country
        ORDER BY TotalRevenue DESC
    """)

    result = db.execute(query).fetchall()

    return {
        "country_sales": [
            {
                "Country": row.Country,
                "TotalRevenue": float(row.TotalRevenue or 0),
                "TotalOrders": int(row.TotalOrders or 0),
                "TotalCustomers": int(row.TotalCustomers or 0)
            }
            for row in result
        ]
    }


# ==========================================
# ORDER STATUS ANALYSIS API
# ==========================================

@app.get("/analytics/order-status")
def order_status_analysis(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            o.OrderStatus,
            COUNT(DISTINCT o.InvoiceNo) AS TotalOrders,
            COALESCE(SUM(oi.Revenue), 0) AS TotalRevenue
        FROM orders o
        LEFT JOIN order_items oi ON o.OrderID = oi.OrderID
        GROUP BY o.OrderStatus
    """)

    result = db.execute(query).fetchall()

    return {
        "order_status": [
            {
                "OrderStatus": row.OrderStatus,
                "TotalOrders": int(row.TotalOrders or 0),
                "TotalRevenue": float(row.TotalRevenue or 0)
            }
            for row in result
        ]
    }

# ==========================================
# MACHINE LEARNING PREDICTION APIs
# ==========================================

# 1. CUSTOMER SEGMENTATION

@app.get("/ml/customer-segmentation/{customer_id}")
def customer_segmentation(
    customer_id: int,
    db: Session = Depends(get_db)
):
    try:
        features = get_customer_features(db, customer_id)

        prediction = predict_customer_segment(features)

        return {
            "CustomerID": customer_id,
            "Model": "K-Means Customer Segmentation",
            "Features": features,
            "Prediction": prediction
        }

    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )


# 2. CUSTOMER ANOMALY DETECTION

@app.get("/ml/customer-anomaly/{customer_id}")
def customer_anomaly(
    customer_id: int,
    db: Session = Depends(get_db)
):
    try:
        features = get_customer_features(db, customer_id)

        prediction = predict_customer_anomaly(features)

        return {
            "CustomerID": customer_id,
            "Model": "Isolation Forest - Customer Anomaly",
            "Features": features,
            "Prediction": prediction
        }

    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )


# 3. TRANSACTION ANOMALY DETECTION

@app.get("/ml/transaction-anomaly/{invoice_no}")
def transaction_anomaly(
    invoice_no: str,
    db: Session = Depends(get_db)
):
    try:
        features = get_transaction_features(db, invoice_no)

        prediction = predict_transaction_anomaly(features)

        return {
            "InvoiceNo": invoice_no,
            "Model": "Isolation Forest - Transaction Anomaly",
            "Features": features,
            "Prediction": prediction
        }

    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )


# ==========================================
# OVERALL CUSTOMER SEGMENTATION API
# ==========================================

@app.get("/analytics/customer-segmentation")
def customer_segmentation_analysis(db: Session = Depends(get_db)):

    try:
        df = calculate_customer_segmentation(db)

        if df.empty:
            return {
                "TotalCustomers": 0,
                "Segments": []
            }

        summary = (
            df.groupby(
                ["Cluster", "CustomerSegment"],
                as_index=False
            )
            .agg(
                CustomerCount=("CustomerID", "count"),
                AverageSpend=("TotalSpend", "mean"),
                AverageOrders=("TotalOrders", "mean"),
                AveragePurchaseFrequency=("PurchaseFrequency", "mean")
            )
            .sort_values("Cluster")
        )

        return {
            "TotalCustomers": int(len(df)),
            "Segments": [
                {
                    "Cluster": int(row["Cluster"]),
                    "CustomerSegment": row["CustomerSegment"],
                    "CustomerCount": int(row["CustomerCount"]),
                    "AverageSpend": round(float(row["AverageSpend"]), 2),
                    "AverageOrders": round(float(row["AverageOrders"]), 2),
                    "AveragePurchaseFrequency": round(
                        float(row["AveragePurchaseFrequency"]), 4
                    )
                }
                for _, row in summary.iterrows()
            ]
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# RFM ANALYSIS API
# ==========================================

@app.get("/analytics/rfm")
def rfm_analysis(db: Session = Depends(get_db)):

    try:
        df = calculate_rfm_analysis(db)

        records = json.loads(df.to_json(orient="records"))

        return {
            "count": len(records),
            "customers": records
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# CUSTOMER INACTIVITY API
# ==========================================

@app.get("/analytics/customer-inactivity")
def customer_inactivity(db: Session = Depends(get_db)):

    try:
        df = calculate_customer_inactivity(db)

        records = json.loads(
            df.to_json(orient="records", date_format="iso")
        )

        return {
            "count": len(records),
            "customers": records
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# CUSTOMER LIFETIME VALUE API
# ==========================================

@app.get("/analytics/clv")
def customer_clv(db: Session = Depends(get_db)):

    try:
        df = calculate_customer_clv(db)

        records = json.loads(df.to_json(orient="records"))

        return {
            "count": len(records),
            "customers": records
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# PRODUCT LIFECYCLE ANALYSIS
# ==========================================

@app.get("/analytics/product-lifecycle")
def product_lifecycle(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            p.StockCode,
            p.Description,
            MIN(o.InvoiceDate) AS FirstSaleDate,
            MAX(o.InvoiceDate) AS LastSaleDate,
            COUNT(DISTINCT o.InvoiceNo) AS TotalOrders,
            SUM(oi.Quantity) AS TotalQuantitySold,
            SUM(oi.Revenue) AS TotalRevenue,
            DATEDIFF(MAX(o.InvoiceDate), MIN(o.InvoiceDate))
                AS ActiveDays,
            DATEDIFF(
                (SELECT MAX(InvoiceDate) FROM orders),
                MAX(o.InvoiceDate)
            ) AS DaysSinceLastSale
        FROM products p
        JOIN order_items oi ON p.StockCode = oi.StockCode
        JOIN orders o ON oi.OrderID = o.OrderID
        WHERE o.OrderStatus = 'COMPLETED'
          AND oi.Quantity > 0
        GROUP BY p.StockCode, p.Description
        ORDER BY TotalRevenue DESC
    """)

    rows = db.execute(query).mappings().all()

    return {
        "count": len(rows),
        "products": [
            {
                "StockCode": r["StockCode"],
                "Description": r["Description"],
                "FirstSaleDate": str(r["FirstSaleDate"]),
                "LastSaleDate": str(r["LastSaleDate"]),
                "TotalOrders": int(r["TotalOrders"]),
                "TotalQuantitySold": int(r["TotalQuantitySold"]),
                "TotalRevenue": float(r["TotalRevenue"] or 0),
                "ActiveDays": int(r["ActiveDays"] or 0),
                "DaysSinceLastSale": int(r["DaysSinceLastSale"] or 0)
            }
            for r in rows
        ]
    }


# ==========================================
# FINANCIAL IMPACT ANALYSIS
# ==========================================

@app.get("/analytics/financial-impact")
def financial_impact(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            SUM(CASE
                WHEN o.OrderStatus = 'COMPLETED'
                THEN oi.Revenue ELSE 0
            END) AS CompletedRevenue,

            SUM(CASE
                WHEN o.OrderStatus = 'CANCELLED'
                THEN ABS(oi.Revenue) ELSE 0
            END) AS CancelledRevenue,

            COUNT(DISTINCT CASE
                WHEN o.OrderStatus = 'COMPLETED'
                THEN o.InvoiceNo
            END) AS CompletedOrders,

            COUNT(DISTINCT CASE
                WHEN o.OrderStatus = 'CANCELLED'
                THEN o.InvoiceNo
            END) AS CancelledOrders,

            COUNT(DISTINCT o.InvoiceNo) AS TotalOrders

        FROM orders o
        JOIN order_items oi ON o.OrderID = oi.OrderID
    """)

    r = db.execute(query).mappings().first()

    completed = float(r["CompletedRevenue"] or 0)
    cancelled = float(r["CancelledRevenue"] or 0)
    total_orders = int(r["TotalOrders"] or 0)
    cancelled_orders = int(r["CancelledOrders"] or 0)

    return {
        "CompletedRevenue": completed,
        "CancelledRevenue": cancelled,
        "NetRevenueAfterCancellations": completed - cancelled,
        "CompletedOrders": int(r["CompletedOrders"] or 0),
        "CancelledOrders": cancelled_orders,
        "TotalOrders": total_orders,
        "CancellationRate": (
            round(cancelled_orders / total_orders * 100, 2)
            if total_orders else 0
        )
    }

# ==========================================
# CUSTOMER 360 API
# ==========================================

@app.get("/customers/{customer_id}/360")
def customer_360(
    customer_id: int,
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            o.CustomerID,
            COUNT(DISTINCT o.InvoiceNo) AS TotalOrders,
            COUNT(DISTINCT oi.StockCode) AS UniqueProducts,
            COALESCE(SUM(oi.Revenue), 0) AS TotalSpend,
            COALESCE(SUM(oi.Quantity), 0) AS TotalQuantity,
            MIN(o.InvoiceDate) AS FirstPurchase,
            MAX(o.InvoiceDate) AS LastPurchase,
            COUNT(DISTINCT o.Country) AS Countries
        FROM orders o
        LEFT JOIN order_items oi ON o.OrderID = oi.OrderID
        WHERE o.CustomerID = :customer_id
          AND o.OrderStatus = 'COMPLETED'
        GROUP BY o.CustomerID
    """)

    r = db.execute(
        query, {"customer_id": customer_id}
    ).mappings().first()

    if r is None:
        raise HTTPException(404, "Customer not found")

    return {
        "CustomerID": r["CustomerID"],
        "TotalOrders": int(r["TotalOrders"]),
        "UniqueProducts": int(r["UniqueProducts"]),
        "TotalSpend": float(r["TotalSpend"]),
        "TotalQuantity": int(r["TotalQuantity"]),
        "FirstPurchase": str(r["FirstPurchase"]),
        "LastPurchase": str(r["LastPurchase"]),
        "Countries": int(r["Countries"])
    }


# ==========================================
# TOP CUSTOMERS API
# ==========================================

@app.get("/analytics/top-customers")
def top_customers(
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            o.CustomerID,
            COUNT(DISTINCT o.InvoiceNo) AS TotalOrders,
            SUM(oi.Revenue) AS TotalSpend,
            SUM(oi.Quantity) AS TotalQuantity
        FROM orders o
        JOIN order_items oi ON o.OrderID = oi.OrderID
        WHERE o.OrderStatus = 'COMPLETED'
          AND o.CustomerID IS NOT NULL
        GROUP BY o.CustomerID
        ORDER BY TotalSpend DESC
        LIMIT :limit
    """)

    rows = db.execute(
        query, {"limit": limit}
    ).mappings().all()

    return {
        "count": len(rows),
        "top_customers": [
            {
                "CustomerID": r["CustomerID"],
                "TotalOrders": int(r["TotalOrders"]),
                "TotalSpend": float(r["TotalSpend"]),
                "TotalQuantity": int(r["TotalQuantity"])
            }
            for r in rows
        ]
    }


# ==========================================
# CUSTOMER INVESTIGATION API
# ==========================================

@app.get("/investigation/customer/{customer_id}")
def investigate_customer(
    customer_id: int,
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            o.InvoiceNo,
            o.InvoiceDate,
            o.Country,
            o.OrderStatus,
            COALESCE(SUM(oi.Quantity), 0) AS TotalQuantity,
            COALESCE(SUM(oi.Revenue), 0) AS TotalRevenue,
            COUNT(oi.LineItemID) AS LineItems
        FROM orders o
        LEFT JOIN order_items oi ON o.OrderID = oi.OrderID
        WHERE o.CustomerID = :customer_id
        GROUP BY
            o.OrderID, o.InvoiceNo, o.InvoiceDate,
            o.Country, o.OrderStatus
        ORDER BY o.InvoiceDate DESC
    """)

    rows = db.execute(
        query, {"customer_id": customer_id}
    ).mappings().all()

    if not rows:
        raise HTTPException(404, "Customer not found")

    return {
        "CustomerID": customer_id,
        "TotalInvoices": len(rows),
        "Investigation": [
            {
                "InvoiceNo": r["InvoiceNo"],
                "InvoiceDate": str(r["InvoiceDate"]),
                "Country": r["Country"],
                "OrderStatus": r["OrderStatus"],
                "TotalQuantity": int(r["TotalQuantity"]),
                "TotalRevenue": float(r["TotalRevenue"]),
                "LineItems": int(r["LineItems"])
            }
            for r in rows
        ]
    }


# ==========================================
# PRODUCT INVESTIGATION API
# ==========================================

@app.get("/investigation/product/{stock_code}")
def investigate_product(
    stock_code: str,
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            o.InvoiceNo,
            o.InvoiceDate,
            o.CustomerID,
            o.Country,
            o.OrderStatus,
            oi.Quantity,
            oi.UnitPrice,
            oi.Revenue
        FROM order_items oi
        JOIN orders o ON oi.OrderID = o.OrderID
        WHERE oi.StockCode = :stock_code
        ORDER BY o.InvoiceDate DESC
        LIMIT 100
    """)

    rows = db.execute(
        query, {"stock_code": stock_code}
    ).mappings().all()

    if not rows:
        raise HTTPException(404, "Product or sales records not found")

    return {
        "StockCode": stock_code,
        "RecordsReturned": len(rows),
        "Investigation": [
            {
                "InvoiceNo": r["InvoiceNo"],
                "InvoiceDate": str(r["InvoiceDate"]),
                "CustomerID": r["CustomerID"],
                "Country": r["Country"],
                "OrderStatus": r["OrderStatus"],
                "Quantity": int(r["Quantity"]),
                "UnitPrice": float(r["UnitPrice"]),
                "Revenue": float(r["Revenue"])
            }
            for r in rows
        ]
    }

# ==========================================
# RETURN ANALYTICS APIs
# ==========================================


@app.get("/products/{stock_code}/returns")
def get_product_returns(
    stock_code: str,
    db: Session = Depends(get_db)
):
    # Product-level return-event summary
    summary_query = text("""
        SELECT
            r.StockCode,
            p.Description,
            COUNT(*) AS TotalEvents,
            SUM(r.ReturnQuantity) AS TotalNegativeQuantity,
            COUNT(DISTINCT r.InvoiceNo) AS TotalInvoices,
            COALESCE(s.TotalSold, 0) AS TotalSold
        FROM return_events r
        LEFT JOIN products p
            ON p.StockCode = r.StockCode
        LEFT JOIN (
            SELECT
                oi.StockCode,
                SUM(oi.Quantity) AS TotalSold
            FROM order_items oi
            JOIN orders o
                ON o.OrderID = oi.OrderID
            WHERE o.OrderStatus = 'COMPLETED'
              AND oi.Quantity > 0
            GROUP BY oi.StockCode
        ) s
            ON s.StockCode = r.StockCode
        WHERE r.StockCode = :stock_code
        GROUP BY
            r.StockCode,
            p.Description,
            s.TotalSold
    """)

    summary = db.execute(
        summary_query,
        {"stock_code": stock_code}
    ).mappings().first()

    if not summary:
        raise HTTPException(
            status_code=404,
            detail="No negative-quantity events found for this product"
        )

    # Category-wise breakdown
    category_query = text("""
        SELECT
            EventCategory,
            COUNT(*) AS EventCount,
            SUM(ReturnQuantity) AS TotalQuantity
        FROM return_events
        WHERE StockCode = :stock_code
        GROUP BY EventCategory
    """)

    categories = db.execute(
        category_query,
        {"stock_code": stock_code}
    ).mappings().all()

    # Individual event history
    events_query = text("""
        SELECT
            InvoiceNo,
            ReturnDate,
            ReturnQuantity,
            UnitPrice,
            CustomerID,
            MatchingStatus,
            EventCategory
        FROM return_events
        WHERE StockCode = :stock_code
        ORDER BY ReturnDate DESC
    """)

    events = db.execute(
        events_query,
        {"stock_code": stock_code}
    ).mappings().all()

    result = dict(summary)

    result["ReturnLikeRate"] = (
        round(
            result["TotalNegativeQuantity"] /
            result["TotalSold"] * 100,
            2
        )
        if result["TotalSold"] > 0 else None
    )

    result["CategoryBreakdown"] = [
        dict(category) for category in categories
    ]

    result["Events"] = [
        dict(event) for event in events
    ]

    return result


@app.get("/customers/{customer_id}/returns")
def get_customer_returns(
    customer_id: int,
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            InvoiceNo,
            StockCode,
            Description,
            ReturnDate,
            ReturnQuantity,
            UnitPrice
        FROM return_events
        WHERE CustomerID = :customer_id
        ORDER BY ReturnDate DESC
    """)

    events = db.execute(
        query,
        {"customer_id": customer_id}
    ).mappings().all()

    if not events:
        return {
            "CustomerID": customer_id,
            "ReturnDataAvailable": False,
            "Message": (
                "No customer-linked return-like records "
                "are available in the current dataset."
            ),
            "TotalReturnEvents": 0,
            "Events": []
        }

    return {
        "CustomerID": customer_id,
        "ReturnDataAvailable": True,
        "TotalReturnEvents": len(events),
        "TotalReturnQuantity": sum(
            event["ReturnQuantity"] for event in events
        ),
        "Events": [dict(event) for event in events]
    }

# ==========================================
# OVERALL RETURN ANALYTICS API
# ==========================================

# ==========================================
# ADVANCED RETURN ANALYTICS API
# ==========================================

@app.get("/analytics/returns")
def return_analytics(
    limit: int = Query(10, ge=1, le=100),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    category: str | None = Query(None),
    search: str | None = Query(None),
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
    db: Session = Depends(get_db)
):

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="Start date cannot be after end date."
        )

    # Build safe SQL filters
    conditions = []
    params = {}

    if category:
        conditions.append(
            "COALESCE(r.EventCategory, 'UNCLASSIFIED') = :category"
        )
        params["category"] = category.upper()

    if search:
        conditions.append("""
            (
                CAST(r.StockCode AS CHAR) LIKE :search
                OR r.Description LIKE :search
                OR r.InvoiceNo LIKE :search
            )
        """)
        params["search"] = f"%{search.strip()}%"

    if start_date:
        conditions.append("r.ReturnDate >= :start_date")
        params["start_date"] = start_date

    if end_date:
        conditions.append(
            "r.ReturnDate < DATE_ADD(:end_date, INTERVAL 1 DAY)"
        )
        params["end_date"] = end_date

    where_clause = (
        "WHERE " + " AND ".join(conditions)
        if conditions else ""
    )

    offset = (page - 1) * page_size

    # 1. Filtered overall summary
    summary_query = text(f"""
        SELECT
            COUNT(*) AS TotalEvents,
            COALESCE(SUM(r.ReturnQuantity), 0) AS TotalNegativeQuantity,
            COUNT(DISTINCT r.InvoiceNo) AS TotalInvoices,
            COUNT(DISTINCT r.StockCode) AS AffectedProducts,
            COUNT(DISTINCT r.CustomerID) AS CustomerLinkedCount
        FROM return_events r
        {where_clause}
    """)

    summary = db.execute(
        summary_query, params
    ).mappings().first()

    # 2. Filtered category breakdown
    category_query = text(f"""
        SELECT
            COALESCE(r.EventCategory, 'UNCLASSIFIED') AS EventCategory,
            COUNT(*) AS EventCount,
            COALESCE(SUM(r.ReturnQuantity), 0) AS TotalQuantity
        FROM return_events r
        {where_clause}
        GROUP BY r.EventCategory
        ORDER BY TotalQuantity DESC
    """)

    categories = db.execute(
        category_query, params
    ).mappings().all()

    # 3. Top affected products
    products_query = text(f"""
        SELECT
            r.StockCode,
            COALESCE(p.Description, MAX(r.Description)) AS Description,
            COUNT(*) AS TotalEvents,
            COALESCE(SUM(r.ReturnQuantity), 0) AS TotalNegativeQuantity,
            COUNT(DISTINCT r.InvoiceNo) AS TotalInvoices
        FROM return_events r
        LEFT JOIN products p
            ON p.StockCode = r.StockCode
        {where_clause}
        GROUP BY r.StockCode, p.Description
        ORDER BY TotalNegativeQuantity DESC
        LIMIT :limit
    """)

    products = db.execute(
        products_query,
        {**params, "limit": limit}
    ).mappings().all()

    # 4. Total matching event count for pagination
    count_query = text(f"""
        SELECT COUNT(*) AS TotalRecords
        FROM return_events r
        {where_clause}
    """)

    total_records = db.execute(
        count_query, params
    ).scalar() or 0

    # 5. Paginated event history
    events_query = text(f"""
        SELECT
            r.InvoiceNo,
            r.StockCode,
            COALESCE(p.Description, r.Description) AS Description,
            r.ReturnDate,
            r.ReturnQuantity,
            r.UnitPrice,
            r.CustomerID,
            r.MatchingStatus,
            COALESCE(r.EventCategory, 'UNCLASSIFIED') AS EventCategory
        FROM return_events r
        LEFT JOIN products p
            ON p.StockCode = r.StockCode
        {where_clause}
        ORDER BY r.ReturnDate DESC, r.EventID DESC
        LIMIT :page_size OFFSET :offset
    """)

    events = db.execute(
        events_query,
        {
            **params,
            "page_size": page_size,
            "offset": offset
        }
    ).mappings().all()

    total_pages = (
        (total_records + page_size - 1) // page_size
    )

    return {
        "Summary": {
            "TotalEvents": int(summary["TotalEvents"] or 0),
            "TotalNegativeQuantity": int(
                summary["TotalNegativeQuantity"] or 0
            ),
            "TotalInvoices": int(summary["TotalInvoices"] or 0),
            "AffectedProducts": int(
                summary["AffectedProducts"] or 0
            ),
            "CustomerLinkedEvents": int(
                summary["CustomerLinkedCount"] or 0
            )
        },

        "CategoryBreakdown": [
            {
                "EventCategory": row["EventCategory"],
                "EventCount": int(row["EventCount"]),
                "TotalQuantity": int(row["TotalQuantity"])
            }
            for row in categories
        ],

        "TopAffectedProducts": [
            {
                "StockCode": row["StockCode"],
                "Description": row["Description"],
                "TotalEvents": int(row["TotalEvents"]),
                "TotalNegativeQuantity": int(
                    row["TotalNegativeQuantity"]
                ),
                "TotalInvoices": int(row["TotalInvoices"])
            }
            for row in products
        ],

        "RecentEvents": [
            {
                "InvoiceNo": row["InvoiceNo"],
                "StockCode": row["StockCode"],
                "Description": row["Description"],
                "ReturnDate": str(row["ReturnDate"]),
                "ReturnQuantity": int(row["ReturnQuantity"]),
                "UnitPrice": float(row["UnitPrice"] or 0),
                "CustomerID": row["CustomerID"],
                "MatchingStatus": row["MatchingStatus"],
                "EventCategory": row["EventCategory"]
            }
            for row in events
        ],

        "Pagination": {
            "CurrentPage": page,
            "PageSize": page_size,
            "TotalRecords": int(total_records),
            "TotalPages": total_pages
        }
    }


# ==========================================
# ANOMALY INVESTIGATION - CRUD OPERATIONS
# ==========================================

# CREATE: Add a customer for investigation

# CREATE: Manually add a customer to anomaly investigation
@app.post("/anomaly-customers")
def add_anomaly_customer(
    customer_id: int = Query(..., gt=0),
    db: Session = Depends(get_db)
):
    # 1. Verify that the customer exists
    customer = db.execute(
        text("""
            SELECT CustomerID
            FROM customers
            WHERE CustomerID = :customer_id
        """),
        {"customer_id": customer_id}
    ).fetchone()

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    # 2. Prevent duplicate active investigation records
    existing = db.execute(
        text("""
            SELECT AnomalyID
            FROM anomaly_customers
            WHERE CustomerID = :customer_id
              AND AnomalyStatus IN ('OPEN', 'UNDER REVIEW')
            LIMIT 1
        """),
        {"customer_id": customer_id}
    ).fetchone()

    if existing:
        return {
            "message": "Customer is already under investigation",
            "AnomalyID": existing[0],
            "CustomerID": customer_id
        }

    # 3. Insert manually selected customer
    try:
        result = db.execute(
            text("""
                INSERT INTO anomaly_customers
                    (CustomerID, AnomalyStatus, Notes)
                VALUES
                    (:customer_id, 'OPEN', :notes)
            """),
            {
                "customer_id": customer_id,
                "notes": "Manually added by business user"
            }
        )

        db.commit()

        return {
            "message": "Customer added successfully",
            "AnomalyID": result.lastrowid,
            "CustomerID": customer_id,
            "AnomalyStatus": "OPEN"
        }

    except Exception:
        db.rollback()
        raise


# READ: View saved anomaly customers
@app.get("/anomaly-customers")
def get_anomaly_customers(
    search: str = Query(None),
    db: Session = Depends(get_db)
):
    query = """
        SELECT
            AnomalyID,
            CustomerID,
            DetectionDate,
            AnomalyStatus,
            Notes
        FROM anomaly_customers
    """

    params = {}

    if search:
        query += """
            WHERE CAST(CustomerID AS CHAR) LIKE :search
               OR AnomalyStatus LIKE :search
               OR Notes LIKE :search
        """
        params["search"] = f"%{search}%"

    query += " ORDER BY DetectionDate DESC"

    records = db.execute(text(query), params).mappings().all()

    return {
        "count": len(records),
        "anomaly_customers": [dict(record) for record in records]
    }


# UPDATE: Update investigation status and notes
@app.put("/anomaly-customers/{anomaly_id}")
def update_anomaly_customer(
    anomaly_id: int,
    status: str = Query(...),
    notes: str = Query(""),
    db: Session = Depends(get_db)
):
    allowed_statuses = ["OPEN", "UNDER REVIEW", "RESOLVED"]

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid status. Use OPEN, UNDER REVIEW, or RESOLVED"
        )

    existing = db.execute(
        text("""
            SELECT AnomalyID
            FROM anomaly_customers
            WHERE AnomalyID = :anomaly_id
        """),
        {"anomaly_id": anomaly_id}
    ).fetchone()

    if not existing:
        raise HTTPException(
            status_code=404,
            detail="Investigation record not found"
        )

    db.execute(
        text("""
            UPDATE anomaly_customers
            SET AnomalyStatus = :status,
                Notes = :notes
            WHERE AnomalyID = :anomaly_id
        """),
        {
            "status": status,
            "notes": notes,
            "anomaly_id": anomaly_id
        }
    )

    db.commit()

    return {
        "message": "Investigation record updated successfully",
        "AnomalyID": anomaly_id,
        "AnomalyStatus": status,
        "Notes": notes
    }


# DELETE: Remove an investigation record
@app.delete("/anomaly-customers/{anomaly_id}")
def delete_anomaly_customer(
    anomaly_id: int,
    db: Session = Depends(get_db)
):
    existing = db.execute(
        text("""
            SELECT AnomalyID
            FROM anomaly_customers
            WHERE AnomalyID = :anomaly_id
        """),
        {"anomaly_id": anomaly_id}
    ).fetchone()

    if not existing:
        raise HTTPException(
            status_code=404,
            detail="Investigation record not found"
        )

    db.execute(
        text("""
            DELETE FROM anomaly_customers
            WHERE AnomalyID = :anomaly_id
        """),
        {"anomaly_id": anomaly_id}
    )

    db.commit()

    return {
        "message": "Investigation record deleted successfully",
        "AnomalyID": anomaly_id
    }
