# Imari+

Imari+ is a clinic finance and operations management system designed to help small and medium-sized healthcare facilities manage their day-to-day financial activities in a centralized platform.

The system aims to simplify financial workflows by providing tools for transaction tracking, expense management, payroll administration, and operational reporting.

## Features

### Current Features

- Login with role-based access (cashier, finance, admin)
- Transactions: record, search, correct and delete, with discounts
- Expenses and staff advances
- Employees: add, edit, remove and restore, with their pay history kept
- Clinical staff with fixed, commission, or base plus commission pay
- Payroll with advances, daily savings and commission suggestions
- Daily timeline that records payments, expenses and corrections, and can't be edited
- Monthly reports, with optional AI insights
- Automatic payroll carry-over on the 1st of each month (the backend must be running at midnight)

### Planned Features

- Screens in more than one language (translation files exist, but no screen uses them yet)
- Advanced analytics and reporting
- Multi-clinic support
- Notifications and alerts
- Inventory management

---

## Who Can Do What

| | Cashier (`USER`) | Finance (`FINANCE`) | Admin (`ADMIN`) |
|---|---|---|---|
| Record transactions | Yes | Yes | Yes |
| See transactions and timeline | Own only | All | All |
| Correct transactions | No | Yes | Yes |
| Delete transactions | No | No | Yes |
| Add timeline notes | No | Yes | Yes |
| Expenses, employees, payroll, reports | No | Yes | Yes |
| Clinical staff, their pay, and user accounts | No | No | Yes |

---

## Tech Stack

### Frontend

- **React**
- **TypeScript**
- **Vite**
- **Axios**
- **React Router**
- **Recharts** (report charts)
- **i18next** (set up for translations)

### Backend

- **Node.js**
- **Express.js**
- **TypeScript**
- **Prisma ORM**

### Database

- **SQLite** (current development database)
- Planned migration to **PostgreSQL**

### Other Tools

- **JWT Authentication**
- **Node Cron** (scheduled tasks)
- **Gemini API** (optional AI insights)

---

## Project Structure

```text
package.json        translation packages used by the frontend

frontend/
├── public/locales/ translation files
└── src/
    ├── api/        calls to the backend
    ├── components/ pages and their parts
    ├── styles/
    └── utils/

backend/
├── prisma/         database, schema, migrations and seed
└── src/
    ├── routes/     URLs and who can use them
    ├── controllers/
    ├── middlewares/
    ├── services/   report calculations
    └── utils/      payroll calculations
```

---

## Getting Started

### Prerequisites

Make sure you have installed:

- Node.js 22.12 or newer
- npm
- Git

---

## Installation

### 1. Get the code and install packages

There are three installs. The one in the main folder is easy to miss, but the frontend won't start without it.

```bash
git clone https://github.com/ImariPlus/imariplus.git
cd imariplus
npm ci

cd backend
npm ci

cd ../frontend
npm ci
```

### 2. Add your settings

These files are ignored by git, so every new copy of the project needs its own.

Create `backend/.env`:

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="a-long-random-value"
FRONTEND_URL="http://localhost:5173"
PORT=4000
ADMIN_PASSWORD="the-password-you-want-for-the-admin"
```

To make a random `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:4000
```

### 3. Set up the database

In the `backend` folder:

```bash
npx prisma generate
npx prisma migrate deploy
```

Then create the admin account and some sample data:

```bash
npx prisma db seed
```

> **Careful:** seeding deletes every transaction and expense in the database first. It also resets the admin password to `ADMIN_PASSWORD`. Only run it on a new copy, never on real data.

### 4. Start the app

Use two terminals and leave both running.

```bash
cd backend
npm run dev
```

```bash
cd frontend
npm run dev
```

Open http://localhost:5173 and log in as `admin@imari.com` with your `ADMIN_PASSWORD`. You can add finance and cashier accounts in **Settings → System Users**.

---

## Settings Reference

| File | Name | What it's for |
|---|---|---|
| `backend/.env` | `DATABASE_URL` | Where the database is. `file:./dev.db` means `backend/prisma/dev.db` |
| `backend/.env` | `JWT_SECRET` | Signs logins. Changing it logs everyone out |
| `backend/.env` | `FRONTEND_URL` | The address the app is opened from. It must match exactly |
| `backend/.env` | `PORT` | Backend port, 4000 if left out |
| `backend/.env` | `ADMIN_PASSWORD` | Only used when seeding |
| `backend/.env` | `GEMINI_API_KEY` | Optional. Needed for AI insights, which send that month's report figures, including clinicians' names, to Google |
| `frontend/.env` | `VITE_API_URL` | The backend's address |

Restart both terminals after changing these.

---

## If Something Goes Wrong

- **Can't log in, or nothing loads:** check that the backend is running and that `backend/.env` isn't empty. `FRONTEND_URL` must match the address in your browser.
- **"Failed to resolve import i18next":** run `npm ci` in the main folder.
- **"AI insights are not configured":** add `GEMINI_API_KEY` to `backend/.env`.
- **`backend/prisma/dev.db` always shows as changed in git:** that's your local data. Avoid `git add .`, so it isn't committed by accident.

---

## How the Money Is Calculated

- **Net revenue** is the full price minus discounts.
- **Net position** is net revenue, minus expenses, minus payroll after advances. Advances are already counted as expenses, so they aren't taken off twice.
- **Commission** is a percentage of what a clinician brought in that month, after discounts. The employee must be linked to the clinician on the Employees page.
- Commission doesn't update by itself once payroll has started. Use **Update commission** before marking someone paid.
- If someone is on payroll, don't also record their salary as an expense, or it will be counted twice.

---

## API Endpoints

### Authentication

- `/api/auth`

### Users

- `/api/users`

### Transactions

- `/api/transactions`

### Physicians

- `/api/physicians`

### Expenses

- `/api/expenses`

### Employees

- `/api/employees`

### Payroll

- `/api/payroll`

### Reports

- `/api/reports`
- `/api/insights`

### Dashboard

- `/api/dashboard`

### Timeline

- `/api/timeline`

---

## Vision

Imari+ aims to become a comprehensive healthcare operations platform that enables clinics to manage finances, employees, and operational activities efficiently while providing transparency and actionable insights.

---

## Author

**Bwiza Agnes Kamirindi**

Kigali, Rwanda

GitHub: https://github.com/bwizaagneskamilindi
