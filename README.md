# ModulPlaner

ModulPlaner is a web app for planning TU Berlin Computer Science Master modules. It scrapes and normalizes module data, stores it in PostgreSQL, and provides an interactive planner UI with filtering, custom modules, and semester/slot assignment.

## What It Does

- Fetches and parses module information from TU Berlin MOSes pages
- Stores normalized module data in PostgreSQL
- Serves a FastAPI backend for filters and module queries
- Provides a browser-based planner with:
  - live filtering
  - add/remove planned modules
  - custom module creation
  - semester assignment with turnus checks
  - competence slot assignment
  - local save/load of study plans

## Tech Stack

- Backend: Python, FastAPI, psycopg, requests
- Frontend: Vanilla JavaScript, HTML, CSS
- Database: PostgreSQL

## Project Structure

- api.py: FastAPI app and API routes
- fetcher.py: data fetch and persistence pipeline
- modul_factory.py, modul.py: parsing and domain models
- frontend/: planner UI

## Getting Started

### 1. Install dependencies

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Configure database environment variables

Set these variables before running:

- POSTGRES_HOST (default: localhost)
- POSTGRES_PORT (default: 5432)
- POSTGRES_DB (default: modulplaner)
- POSTGRES_USER (default: modulplaner)
- POSTGRES_PASSWORD (default: modulplaner)

### 3. Load module data into PostgreSQL

```powershell
python fetcher.py
```

### 4. Start the app

```powershell
python -m uvicorn api:app --host 127.0.0.1 --port 8000
```

Open: http://127.0.0.1:8000/

## Notes

- Study plan state is stored in browser localStorage.
- Data quality depends on upstream HTML structure from TU Berlin MOSes pages.
