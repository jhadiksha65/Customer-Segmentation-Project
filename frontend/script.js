"use strict";

/* ============================================
   Customer Segmentation Dashboard
   ============================================ */

const SEGMENT_COLORS = {
  "Champions": "segment-champions",
  "Loyal Customers": "segment-loyal-customers",
  "Potential Loyalists": "segment-potential-loyalists",
  "At Risk": "segment-at-risk",
  "Lost": "segment-lost",
};

let rfmThresholds = null;
let customersChart = null;
let revenueChart = null;

/* ---- Formatters ---- */

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value) {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100);
}

/* ---- RFM Scoring (mirrors Python backend) ---- */

function computeQuartileThresholds(values, ascending) {
  const sorted = [...values].sort((a, b) => (ascending ? a - b : b - a));
  const len = sorted.length;

  return [0.25, 0.5, 0.75].map((q) => {
    const index = Math.floor(q * len);
    return sorted[Math.min(index, len - 1)];
  });
}

function assignQuartileScore(value, thresholds, reverse) {
  const labels = reverse ? [4, 3, 2, 1] : [1, 2, 3, 4];
  const [q1, q2, q3] = thresholds;

  if (reverse) {
    if (value <= q1) return labels[0];
    if (value <= q2) return labels[1];
    if (value <= q3) return labels[2];
    return labels[3];
  }

  if (value <= q1) return labels[0];
  if (value <= q2) return labels[1];
  if (value <= q3) return labels[2];
  return labels[3];
}

function buildRfmThresholds(customers) {
  const recencyValues = customers.map((c) => c.Recency);
  const frequencyValues = customers.map((c) => c.Frequency);
  const monetaryValues = customers.map((c) => c.Monetary);

  return {
    recency: computeQuartileThresholds(recencyValues, true),
    frequency: computeQuartileThresholds(frequencyValues, true),
    monetary: computeQuartileThresholds(monetaryValues, true),
  };
}

function scoreRecency(recency) {
  return assignQuartileScore(recency, rfmThresholds.recency, true);
}

function scoreFrequency(frequency) {
  return assignQuartileScore(frequency, rfmThresholds.frequency, false);
}

function scoreMonetary(monetary) {
  return assignQuartileScore(monetary, rfmThresholds.monetary, false);
}

function predictSegment(recency, frequency, monetary) {
  const rScore = scoreRecency(recency);
  const fScore = scoreFrequency(frequency);
  const mScore = scoreMonetary(monetary);
  const rfmScore = rScore + fScore + mScore;

  let segment;
  if (rfmScore >= 10) segment = "Champions";
  else if (rfmScore >= 8) segment = "Loyal Customers";
  else if (rfmScore >= 6) segment = "Potential Loyalists";
  else if (rfmScore >= 4) segment = "At Risk";
  else segment = "Lost";

  return { rScore, fScore, mScore, rfmScore, segment };
}

/* ---- KPI Population ---- */

function populateKpis(summary, segmentCounts) {
  document.getElementById("kpi-total-customers").textContent =
    formatNumber(summary.total_customers);

  document.getElementById("kpi-total-revenue").textContent =
    formatCurrency(summary.total_revenue);

  document.getElementById("kpi-avg-monetary").textContent =
    formatCurrency(summary.average_monetary);

  document.getElementById("kpi-champions").textContent =
    formatNumber(segmentCounts["Champions"] || 0);
}

/* ---- Business Insights ---- */

function computeSegmentRevenue(customers) {
  const revenueBySegment = {};

  customers.forEach((customer) => {
    const segment = customer.Segment;
    revenueBySegment[segment] = (revenueBySegment[segment] || 0) + customer.Monetary;
  });

  return revenueBySegment;
}

function getSegmentExtreme(revenueBySegment, compareFn) {
  return Object.entries(revenueBySegment).reduce((extreme, entry) => {
    if (!extreme) return entry;
    return compareFn(entry[1], extreme[1]) ? entry : extreme;
  }, null);
}

function populateBusinessInsights(summary, segmentCounts, customers) {
  const totalCustomers = summary.total_customers;
  const revenueBySegment = computeSegmentRevenue(customers);

  const largestSegment = Object.entries(segmentCounts).reduce(
    (max, entry) => (entry[1] > max[1] ? entry : max)
  );

  const highestRevenue = getSegmentExtreme(revenueBySegment, (a, b) => a > b);
  const lowestRevenue = getSegmentExtreme(revenueBySegment, (a, b) => a < b);

  const atRiskCount = segmentCounts["At Risk"] || 0;
  const championsCount = segmentCounts["Champions"] || 0;
  const championsPct = (championsCount / totalCustomers) * 100;

  document.getElementById("insight-largest-segment").textContent =
    `${largestSegment[0]} (${formatNumber(largestSegment[1])})`;
  document.getElementById("insight-largest-segment-rec").textContent =
    "Tailor marketing and service levels to this group to protect your largest customer base.";

  document.getElementById("insight-highest-revenue").textContent =
    `${highestRevenue[0]} — ${formatCurrency(highestRevenue[1])}`;
  document.getElementById("insight-highest-revenue-rec").textContent =
    "Invest in VIP perks, loyalty rewards, and upsell campaigns to maximize lifetime value.";

  document.getElementById("insight-lowest-revenue").textContent =
    `${lowestRevenue[0]} — ${formatCurrency(lowestRevenue[1])}`;
  document.getElementById("insight-lowest-revenue-rec").textContent =
    "Evaluate win-back offers or reduce spend on segments that contribute minimal revenue.";

  document.getElementById("insight-avg-spend").textContent =
    formatCurrency(summary.average_monetary);
  document.getElementById("insight-avg-spend-rec").textContent =
    "Use this benchmark to spot underperforming segments and set realistic upsell targets.";

  document.getElementById("insight-at-risk").textContent =
    `${formatNumber(atRiskCount)} customers`;
  document.getElementById("insight-at-risk-rec").textContent =
    "Launch re-engagement emails and time-limited discounts before these customers churn.";

  document.getElementById("insight-champions-pct").textContent =
    formatPercent(championsPct);
  document.getElementById("insight-champions-pct-rec").textContent =
    championsPct >= 25
      ? "A strong champion base — continue rewarding loyalty to grow this share further."
      : "Expand referral and loyalty programs to convert more customers into champions.";
}
/* ---- Charts ---- */

function drawCustomersChart(segmentCounts) {

  const ctx = document.getElementById("customersChart");

  if (customersChart) customersChart.destroy();

  customersChart = new Chart(ctx, {
      type: "bar",
      data: {
          labels: Object.keys(segmentCounts),
          datasets: [{
              label: "Customers",
              data: Object.values(segmentCounts),
              backgroundColor: [
                  "#6366F1",
                  "#8B5CF6",
                  "#06B6D4",
                  "#F59E0B",
                  "#EF4444"
              ]
          }]
      },
      options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
              legend: {
                  display: false
              }
          }
      }
  });
}

function drawRevenueChart(customers) {

  const revenue = {};

  customers.forEach(c => {
      revenue[c.Segment] = (revenue[c.Segment] || 0) + c.Monetary;
  });

  const ctx = document.getElementById("revenueChart");

  if (revenueChart) revenueChart.destroy();

  revenueChart = new Chart(ctx, {
      type: "doughnut",
      data: {
          labels: Object.keys(revenue),
          datasets: [{
              data: Object.values(revenue),
              backgroundColor: [
                  "#6366F1",
                  "#8B5CF6",
                  "#06B6D4",
                  "#F59E0B",
                  "#EF4444"
              ]
          }]
      },
      options: {
          responsive: true,
          maintainAspectRatio: false
      }
  });
}

const SEGMENT_RECOMMENDATIONS = {
  "Champions":
    "Reward loyalty with exclusive offers, early product access, and VIP support to retain your highest-value customers.",
  "Loyal Customers":
    "Encourage repeat purchases with personalized bundles, loyalty points, and cross-sell recommendations.",
  "Potential Loyalists":
    "Nurture this group with targeted onboarding, welcome-back offers, and incentives to increase purchase frequency.",
  "At Risk":
    "Act quickly with re-engagement emails, limited-time discounts, and feedback surveys before they churn.",
  "Lost":
    "Consider low-cost win-back campaigns or reduce marketing spend — focus resources on more responsive segments.",
};

/* ---- Prediction Form ---- */

function getSegmentRecommendation(segment) {
  return SEGMENT_RECOMMENDATIONS[segment] || SEGMENT_RECOMMENDATIONS["Lost"];
}

function setupPredictionForm() {
  const form = document.getElementById("prediction-form");
  const resultEl = document.getElementById("prediction-result");

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const recency = Number(document.getElementById("input-recency").value);
    const frequency = Number(document.getElementById("input-frequency").value);
    const monetary = Number(document.getElementById("input-monetary").value);

    if (!rfmThresholds) return;

    const result = predictSegment(recency, frequency, monetary);
    const segmentClass = SEGMENT_COLORS[result.segment] || "segment-lost";

    document.getElementById("result-segment").textContent = result.segment;
    document.getElementById("result-segment").className =
      `result-segment-badge ${segmentClass}`;
    document.getElementById("result-rfm-score").textContent = result.rfmScore;
    document.getElementById("result-recommendation").textContent =
      getSegmentRecommendation(result.segment);

    resultEl.classList.remove("hidden");
  });
}

/* ---- Data Loading ---- */

async function loadDashboard() {
  try {
    const response = await fetch("data.json");

    if (!response.ok) {
      throw new Error(`Failed to load data.json (${response.status})`);
    }

    const data = await response.json();

    rfmThresholds = buildRfmThresholds(data.customers);

    populateKpis(data.summary, data.segment_counts);
    populateBusinessInsights(data.summary, data.segment_counts, data.customers);
    drawCustomersChart(data.segment_counts);
    drawRevenueChart(data.customers);
    setupPredictionForm();
  } catch (error) {
    document.getElementById("insight-largest-segment-rec").textContent =
      `Error loading data: ${error.message}`;
    console.error("Dashboard load error:", error);
  }
}

document.addEventListener("DOMContentLoaded", loadDashboard);
