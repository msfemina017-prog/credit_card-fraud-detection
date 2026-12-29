# Sentinel — Credit Card Fraud Detection

A full-stack B.Tech project for exploring credit-card transaction risk with React, Django, SQLite, and a saved Scikit-learn model. Sentinel includes account-based workspaces, fraud predictions, per-user history, dashboard statistics, and a responsive light/dark interface.

> **Educational project:** Model predictions are for demonstration and academic review. They are not financial advice or a substitute for a production fraud-monitoring system.

## Features

- Django session authentication with Django password hashing and CSRF protection.
- Registration, login, logout, and editable account profile.
- Existing Scikit-learn model and scaler used for transaction predictions.
- User-scoped transaction history and dashboard statistics.
- Staff-only administration dashboard with user management, platform-wide transactions, and fraud reports.
- Responsive Navy Blue/Purple dashboard with activity and prediction charts.
- Light and dark themes (saved in the browser).
- PCA fields displayed as **PCA Feature 01–28**; backend model inputs keep the source schema/order: `Time`, `V1` through `V28`, `Amount`.

## Project layout

```text
Backend/
  api/                 Django API, transaction model, migrations, tests
  fraud_api/           Django settings and URL configuration
  best_fraud_detection_model.pkl
  fraud_detection_scaler.pkl
  requirements.txt
Frontend/
  src/                 React application and responsive styles
```

The model/scaler files are existing project assets and must be present in `Backend/` for the API to start. The SQLite database is created and migrated locally; it is not checked in.

## Run locally (Windows)

### 1. Start the Django API

From the project root:

```powershell
cd Backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

If PowerShell prevents local activation scripts, run the environment's interpreter directly, for example `.\.venv\Scripts\python.exe manage.py migrate`.

### 2. Start the React app

In another terminal, from the project root:

```powershell
cd Frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to Django at `http://127.0.0.1:8000`.

### 3. Open the administration dashboard

Create a Django staff account (or use an existing staff account), then open `http://localhost:5173/admin` and sign in. For example, from `Backend/`, run `python manage.py createsuperuser`. Only active Django staff users can access the admin API. The standard Django admin remains available at `http://127.0.0.1:8000/admin/`.

## Configuration

Local development uses `DEBUG=true` and a development-only Django secret by default. Before deployment, set:

- `DJANGO_DEBUG=false`
- `DJANGO_SECRET_KEY` to a unique, private value
- `DJANGO_ALLOWED_HOSTS` to a comma-separated list of trusted hosts
- `FRONTEND_ORIGINS` to a comma-separated list of exact frontend origins

When deploying frontend and API on different origins, set the frontend build variable `VITE_API_BASE` to the API origin and configure `FRONTEND_ORIGINS` for those exact HTTPS origins. For a truly cross-site deployment, also set `SESSION_COOKIE_SAMESITE=None` and `CSRF_COOKIE_SAMESITE=None`; HTTPS is required because production cookies are marked secure.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/auth/csrf/` | Set the CSRF cookie |
| `POST` | `/api/auth/register/` | Register and sign in |
| `POST` | `/api/auth/login/` | Start a session |
| `POST` | `/api/auth/admin-login/` | Start a session for an active Django staff user |
| `POST` | `/api/auth/logout/` | End the current session |
| `GET` | `/api/auth/me/` | Get the signed-in user |
| `POST` | `/api/auth/profile/` | Update profile fields |
| `POST` | `/api/predict/` | Predict and save a transaction |
| `GET` | `/api/transactions/` | Get the current user's latest 100 transactions |
| `GET` | `/api/stats/` | Get current-user dashboard statistics |
| `GET` | `/api/admin/overview/` | Staff-only platform-wide user and transaction totals |
| `GET` | `/api/admin/users/?search=...` | Staff-only searchable user list |
| `PATCH` / `DELETE` | `/api/admin/users/<id>/` | Staff-only user edit and deletion |
| `GET` | `/api/admin/transactions/?search=...&result=...` | Staff-only searchable and filterable transaction history |
| `GET` | `/api/admin/reports/` | Staff-only all-time outcomes and daily 30-day totals |

Mutating endpoints require a valid session and CSRF token as applicable. Admin endpoints additionally require an active Django staff account. A prediction request contains exactly 30 numeric values in this order: `Time`, `V1`…`V28`, `Amount`.

## Tests and checks

```powershell
cd Backend
python manage.py test api
python manage.py check
cd ..\Frontend
npm run lint
npm run build
```

## Model and dataset notes

The frontend's PCA labels are presentation-only. It sends the 28 entered values in their original sequence. The API constructs the model frame with the original `Time`, `V1`–`V28`, `Amount` feature names and applies the saved scaler to `Time` and `Amount`, matching the existing inference flow.
