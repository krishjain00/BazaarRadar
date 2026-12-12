# BazaarRadar

**Hyperlocal Retail Intelligence & Product Discovery Platform**

BazaarRadar helps local shopkeepers understand product demand, discover trending products in their area, and make better inventory decisions. It also helps customers discover products available at nearby shops.

## Project Overview

BazaarRadar is being developed as a modular monolith.

The platform has two major user groups:

- **Shopkeepers:** List products, manage shop information, maintain inventory and sales data, and receive demand-based recommendations.
- **Customers:** Discover nearby shops and products, view publicly available prices and stock information, and contact shopkeepers.

### Shop Participation Modes

- **Basic Listing Mode:** Shopkeepers can list products without maintaining inventory or sales records. Recommendations are not available in this mode.
- **Intelligence Mode:** Shopkeepers can maintain inventory and sales information and receive recommendations when sufficient data is available.

Customer discovery supports shops in both modes.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| Geospatial support | PostGIS |
| ORM | SQLAlchemy |
| Migrations | Alembic |
| Database driver | Psycopg |
| Containerization | Docker, Docker Compose |
| Frontend | Under development |

## Repository Structure

```text
BazaarRadar/
│
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── modules/
│   │   ├── main.py
│   │   └── models.py
│   └── pyproject.toml
│
├── database/
│   ├── models/
│   ├── migrations/
│   │   └── versions/
│   ├── seed/
│   ├── base.py
│   ├── alembic.ini
│   └── pyproject.toml
│
├── frontend/
├── docs/
├── scripts/
│
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

### Architecture Responsibilities

**Database package**

Owns database schema definitions, SQLAlchemy models, Alembic migrations, and seed data.

**Backend package**

Owns FastAPI application, API endpoints, authentication, business logic, database connections, sessions, repositories, and services.

The backend imports database models from the shared database package. Database schema and migrations are not maintained inside the backend.

## Prerequisites

Install the following before starting development:

- Git
- Python 3.11 or newer
- Docker Desktop with Docker Compose
- PostgreSQL-compatible client (optional, for database inspection)

## Local Development Setup

### 1. Clone the repository

```powershell
git clone <REPOSITORY_URL>
cd BazaarRadar
```

### 2. Configure environment variables

Copy the root environment example:

```powershell
Copy-Item .env.example .env
```

Update the root `.env` file with your local configuration.

Required variables:

```env
POSTGRES_HOST=localhost
POSTGRES_PORT=5433

POSTGRES_DB=bazaar_radar
POSTGRES_USER=bazaar_user
POSTGRES_PASSWORD=change_me

SECRET_KEY=replace-with-a-long-random-secret
```

Never commit the actual `.env` file or share its secrets.

### 3. Start PostgreSQL with PostGIS

Start the database container:

```powershell
docker compose up -d db
```

Check container status:

```powershell
docker compose ps
```

Wait until the database reports a healthy status.

The database is exposed on port `5433` on the local machine and uses port `5432` inside the container.

### 4. Create the shared Python environment

Run these commands from the repository root:

```powershell
python -m venv .venv
```

Activate it:

```powershell
.\.venv\Scripts\Activate.ps1
```

Upgrade pip:

```powershell
python -m pip install --upgrade pip
```

### 5. Install the database package

From the repository root:

```powershell
python -m pip install -e .\database
```

### 6. Install the backend package

```powershell
python -m pip install -e .\backend
```

Both packages use the same root virtual environment.

### 7. Apply database migrations

Run from the repository root:

```powershell
alembic -c database/alembic.ini upgrade head
```

This creates the application database tables using the migration history maintained by the database package.

Check the current migration:

```powershell
alembic -c database/alembic.ini current
```

Check whether the database schema matches the ORM models:

```powershell
alembic -c database/alembic.ini check
```

### 8. Start the FastAPI backend

Run from the repository root:

```powershell
python -m uvicorn app.main:app --app-dir backend --reload
```

The API will be available at:

- API: http://127.0.0.1:8000
- Swagger documentation: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc

### 9. Verify the backend

Open another PowerShell terminal from the repository root and activate the same virtual environment.

Check the application:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

Check database connectivity:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health/db
```

Both endpoints should return a successful response.

## Database Development

Database schema changes must be managed through the `database/` package.

### Create a new migration

After modifying the SQLAlchemy models:

```powershell
alembic -c database/alembic.ini revision --autogenerate -m "describe_your_change"
```

Review the generated migration file before applying it.

### Apply migrations

```powershell
alembic -c database/alembic.ini upgrade head
```

### Roll back one migration

```powershell
alembic -c database/alembic.ini downgrade -1
```

Never modify an already-applied migration that is shared with other contributors. Create a new migration instead.

## Development Guidelines

1. Work within the appropriate package.
2. Keep database schema and migration changes inside `database/`.
3. Keep API endpoints and business logic inside `backend/`.
4. Do not commit `.env`, virtual environments, caches, or generated package metadata.
5. Review autogenerated migrations before applying them.
6. Do not delete or reset shared database volumes.
7. Keep documentation updated when architecture or development instructions change.

## Important Notes for Contributors

- Always run commands from the repository root unless specified otherwise.
- Use the root `.env` file for local configuration.
- Use the shared root `.venv` for both Python packages.
- The database package must be installed before running the backend.
- Run database migrations before starting development against a fresh database.
- Never run `docker compose down -v` on a database containing data you want to preserve.

## Project Status

BazaarRadar is under active development.

Current development focus includes database infrastructure, backend architecture, API implementation, and the core retail intelligence workflow.