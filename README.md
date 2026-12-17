# Saudi HR Portal

Full-stack HR management portal built with **Next.js 15**, **TypeScript**, **Tailwind CSS**, and **SQLite** (`node:sqlite`), tailored for Saudi Arabia retail / multi-store operations.

## Features
- **All-in-One Employee Master**: `Emp No.`, Name (English & Arabic), Nationality (Saudi / Expat), Job Title, Joining Date, Contact details, and Compensation (`Basic`, `Housing`, `Transport`, `Other`).
- **Saudi Compliance & Document Expiry**:
  - Iqama / National ID tracking and expiry alerts (Expired / Critical ≤30d / Warning ≤90d)
  - Passport, Qiwa Contract Reference & Expiry, GOSI registration & calculation, Medical Insurance, and WPS/Mudad IBAN
  - Saudi Labor Law annual leave accrual (21 days `< 5` years, 30 days `>= 5` years) and End-of-Service Benefit (EOSB Art. 84 & 85) estimator
- **2026 Leave & Vacation Plan**:
  - Month-by-month 2026 Annual Vacation Matrix (`Jan`–`Dec`) plus full Leave Request & Approval log with Exit/Re-Entry Visa and Air Ticket tracking
- **Dynamic Stores & Departments (Scalable)**:
  - Pre-seeded with `Store 1` through `Store 6` and standard retail departments
  - Add new stores, rename branches, update cities/locations/managers, deactivate or remove unused stores anytime
- **Store & Department Swapping**:
  - Temporary Swap (retains Home Store while clearly showing Current Working Store + 1-click Return Home), Permanent Transfer, and Two-Way Employee Swap with full audit history
- **Excel Import & Export (`Vacation Plan.xlsx`)**:
  - Upload `.xlsx` / `.xls` / `.csv` files directly in the browser, auto-detect sheet `2026` and map columns (`Emp No.`, `Employee Name`, `Store`, `Department`, `Iqama`, leave dates, or `Jan`–`Dec` columns), and export back to `.xlsx`.

## Running Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Running Tests & Production Build
```bash
npm test
npm run build
npm run start
```
