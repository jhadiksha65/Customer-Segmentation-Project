import pandas as pd
import json
import os

# Read segmented customer data
df = pd.read_csv("output/customer_segments.csv")

# Create frontend folder if it doesn't exist
os.makedirs("frontend", exist_ok=True)

# Dashboard summary
summary = {
    "total_customers": int(df.shape[0]),
    "total_revenue": round(float(df["Monetary"].sum()), 2),
    "average_recency": round(float(df["Recency"].mean()), 2),
    "average_frequency": round(float(df["Frequency"].mean()), 2),
    "average_monetary": round(float(df["Monetary"].mean()), 2)
}

# Segment counts
segment_counts = df["Segment"].value_counts().to_dict()

# Customer records
customers = df.to_dict(orient="records")

dashboard_data = {
    "summary": summary,
    "segment_counts": segment_counts,
    "customers": customers
}

# Save JSON
with open("frontend/data.json", "w") as f:
    json.dump(dashboard_data, f, indent=4)

print("✅ data.json created successfully!")