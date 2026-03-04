# Marketing Decision Intelligence Platform

A lightweight **Marketing Decision Intelligence Platform** built to help e-commerce teams monitor marketing performance, generate actionable insights, and make structured decisions based on data.

The system focuses on **performance monitoring, decision tracking, and profitability analysis** using marketing spend and sales data.

---

# Key Features

## Dashboard
Provides a quick overview of marketing performance including:

- Spend tracking
- Revenue monitoring
- POAS (Profit on Ad Spend)
- Data freshness indicators

---

## CSV Data Ingestion
The platform uses a **CSV-first ingestion strategy** to simplify data integration.

Users can upload:

- Meta Ads Spend CSV
- Sales Summary CSV

The system validates, parses, and stores the data in the database.

---

## Decision Tickets System

A structured decision management system that allows teams to track actions taken based on marketing performance.

Ticket types:

- **KEEP** – continue current strategy
- **FIX** – adjust campaigns or creatives
- **STOP** – pause underperforming campaigns

Each ticket contains:

- Reason
- Evidence
- Owner
- Deadline
- Outcome
- Status

---

## Weekly Review

A performance summary that shows:

- Average POAS
- Total Spend
- New Decision Tickets
- Ticket Closure Rate

The page also includes an **Executive Summary** highlighting the key insights from the week.

---

## Monthly Close

A financial summary that calculates:

- Total Revenue
- Ad Spend
- Fixed Costs
- Net Profit/Loss
- POAS_B performance vs target

This helps evaluate **overall business profitability**, not just ad performance.

---

# Tech Stack

### Frontend
- Next.js 14
- React
- TypeScript
- Tailwind CSS
- next-intl (multi-language support)

### Backend
- Supabase
- PostgreSQL
- Postgres Functions (RPC)

### Data Handling
- CSV ingestion
- Server-side validation
- Structured decision tracking

---


---

# Design Philosophy

This project follows a **Decision Intelligence approach** instead of traditional analytics dashboards.

The goal is not only to **display data**, but to **drive decisions**.

Each insight should lead to an **actionable decision ticket** that the team can track and resolve.

---

# Future Improvements

- Automatic Decision Ticket generation
- Data quality monitoring
- Campaign level analysis
- AI-generated executive summaries
- Automated reporting

---

# Author

Developed as part of a **Marketing Intelligence MVP** project.

