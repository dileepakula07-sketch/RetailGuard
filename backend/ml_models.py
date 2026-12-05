
import os
import joblib

MODEL_DIR = os.path.join(
    os.path.dirname(__file__),
    "models"
)

# Load saved machine learning models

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


def test_models():

    print("Customer Segmentation Model: Loaded")
    print("Customer Segmentation Scaler: Loaded")
    print("Customer Anomaly Model: Loaded")
    print("Transaction Anomaly Model: Loaded")

    print("\nAll ML models loaded successfully!")


if __name__ == "__main__":
    test_models()
