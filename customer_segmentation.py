# ============================================
# Customer Segmentation Project
# Step 1: Load Data
# Step 2: Clean Data
# Step 3: Perform RFM Analysis
# ============================================

# Import Libraries
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

# --------------------------------------------
# Load Dataset
# --------------------------------------------

FILE_PATH = "data/Online Retail.xlsx"

df = pd.read_excel(FILE_PATH)

print("=" * 50)
print("ORIGINAL DATASET")
print("=" * 50)

print("\nFirst 5 Rows:")
print(df.head())

print("\nDataset Shape:")
print(df.shape)

print("\nColumn Names:")
print(df.columns)

print("\nDataset Information:")
df.info()

print("\nMissing Values:")
print(df.isnull().sum())

# --------------------------------------------
# Data Cleaning
# --------------------------------------------

print("\n" + "=" * 50)
print("DATA CLEANING")
print("=" * 50)

# Remove rows with missing CustomerID
df = df.dropna(subset=["CustomerID"])

# Remove cancelled invoices
df = df[~df["InvoiceNo"].astype(str).str.startswith("C")]

# Remove invalid Quantity
df = df[df["Quantity"] > 0]

# Remove invalid UnitPrice
df = df[df["UnitPrice"] > 0]

# Create TotalPrice column
df["TotalPrice"] = df["Quantity"] * df["UnitPrice"]

print("\nDataset Shape After Cleaning:")
print(df.shape)

print("\nMissing Values After Cleaning:")
print(df.isnull().sum())

print("\nFirst 5 Rows After Cleaning:")
print(df.head())

# --------------------------------------------
# RFM Analysis
# --------------------------------------------

print("\n" + "=" * 50)
print("RFM ANALYSIS")
print("=" * 50)

# Latest purchase date + 1 day
snapshot_date = df["InvoiceDate"].max() + pd.Timedelta(days=1)

# Create RFM Table
rfm = df.groupby("CustomerID").agg({
    "InvoiceDate": lambda x: (snapshot_date - x.max()).days,
    "InvoiceNo": "nunique",
    "TotalPrice": "sum"
})

# Rename Columns
rfm.columns = ["Recency", "Frequency", "Monetary"]

print("\nFirst 10 Customers in RFM Table:")
print(rfm.head(10))

print("\nRFM Table Shape:")
print(rfm.shape)

# Save RFM Table
rfm.to_csv("output/rfm_table.csv", index=True)

print("\n✅ RFM table saved successfully!")
print("Location: output/rfm_table.csv")
# --------------------------------------------
# RFM Scoring
# --------------------------------------------

print("\n" + "=" * 50)
print("RFM SCORING")
print("=" * 50)

# Recency: lower is better
rfm["R_Score"] = pd.qcut(
    rfm["Recency"],
    4,
    labels=[4, 3, 2, 1]
).astype(int)

# Frequency: higher is better
rfm["F_Score"] = pd.qcut(
    rfm["Frequency"].rank(method="first"),
    4,
    labels=[1, 2, 3, 4]
).astype(int)

# Monetary: higher is better
rfm["M_Score"] = pd.qcut(
    rfm["Monetary"],
    4,
    labels=[1, 2, 3, 4]
).astype(int)

# Total RFM Score
rfm["RFM_Score"] = (
    rfm["R_Score"] +
    rfm["F_Score"] +
    rfm["M_Score"]
)

print("\nRFM Scores:")
print(rfm.head())
# --------------------------------------------
# Customer Segmentation
# --------------------------------------------

def customer_segment(score):
    if score >= 10:
        return "Champions"
    elif score >= 8:
        return "Loyal Customers"
    elif score >= 6:
        return "Potential Loyalists"
    elif score >= 4:
        return "At Risk"
    else:
        return "Lost"


rfm["Segment"] = rfm["RFM_Score"].apply(customer_segment)

print("\nCustomer Segments:")
print(rfm["Segment"].value_counts())

# Save segmented customers
rfm.to_csv("output/customer_segments.csv")

print("\n✅ Customer Segments saved!")
# --------------------------------------------
# Data Visualization
# --------------------------------------------

import os

print("\n" + "=" * 50)
print("GENERATING CHARTS")
print("=" * 50)

# Create charts folder if it doesn't exist
os.makedirs("charts", exist_ok=True)

# ----------------------------
# Bar Chart - Customers by Segment
# ----------------------------
plt.figure(figsize=(10,6))

rfm["Segment"].value_counts().plot(kind="bar")

plt.title("Customers by Segment")
plt.xlabel("Segment")
plt.ylabel("Number of Customers")
plt.xticks(rotation=20)

plt.tight_layout()
plt.savefig("charts/customers_by_segment.png")
plt.close()

# ----------------------------
# Pie Chart - Customer Distribution
# ----------------------------
plt.figure(figsize=(8,8))

rfm["Segment"].value_counts().plot(
    kind="pie",
    autopct="%1.1f%%"
)

plt.ylabel("")
plt.title("Customer Segment Distribution")

plt.tight_layout()
plt.savefig("charts/customer_distribution.png")
plt.close()

# ----------------------------
# Recency Histogram
# ----------------------------
plt.figure(figsize=(10,6))

plt.hist(rfm["Recency"], bins=30)

plt.title("Recency Distribution")
plt.xlabel("Days")
plt.ylabel("Customers")

plt.tight_layout()
plt.savefig("charts/recency_distribution.png")
plt.close()

# ----------------------------
# Frequency Histogram
# ----------------------------
plt.figure(figsize=(10,6))

plt.hist(rfm["Frequency"], bins=30)

plt.title("Frequency Distribution")
plt.xlabel("Frequency")
plt.ylabel("Customers")

plt.tight_layout()
plt.savefig("charts/frequency_distribution.png")
plt.close()

# ----------------------------
# Monetary Histogram
# ----------------------------
plt.figure(figsize=(10,6))

plt.hist(rfm["Monetary"], bins=30)

plt.title("Monetary Distribution")
plt.xlabel("Amount")
plt.ylabel("Customers")

plt.tight_layout()
plt.savefig("charts/monetary_distribution.png")
plt.close()

print("✅ Charts created successfully!")
# --------------------------------------------
# Build Dashboard Data
# --------------------------------------------

import subprocess

print("\n" + "=" * 50)
print("BUILDING DASHBOARD")
print("=" * 50)

result = subprocess.run(["python", "build_dashboard.py"])

if result.returncode == 0:
    print("✅ Dashboard updated successfully!")
else:
    print("❌ Failed to build dashboard.")