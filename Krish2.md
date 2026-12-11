# BazaarRadar — Backend & Database Setup

**Module:** Backend Infrastructure & Database  
**Database:** PostgreSQL + PostGIS  
**Backend Framework:** FastAPI  
**ORM:** SQLAlchemy 2.x  
**Migration Tool:** Alembic  
**Architecture:** Modular Monolith  
**Branch:** `feature/database-schema`

---

# Part 1 — Work Completed

## 1. Created a Feature Branch

Database-related implementation ko isolate rakhne ke liye separate Git branch create ki.

```powershell
git switch -c feature/database-schema
```

All database implementation work is being done on this branch instead of directly on `main`.

## 2. Configured Database Connection

Created/updated:

- `backend/app/core/database.py`
- `backend/app/main.py`

In files, we configured:

- SQLAlchemy database engine.
- Database connection using the project configuration.
- Session management.
- SQLAlchemy Declarative Base.
- Database dependency for FastAPI.
- Health-check endpoints.

### Tested the FastAPI server

Command:

```powershell
uvicorn app.main:app --reload
```

The following endpoints were tested:

**Health Check**

URL: `http://127.0.0.1:8000/health`

Expected response:

```json
{
  "status": "ok"
}
```

**Database Health Check**

URL: `http://127.0.0.1:8000/health/db`

Expected response:

```json
{
  "status": "ok",
  "database": "connected"
}
```

Both endpoints were tested successfully.

## 3. Configured Backend Dependencies

Updated `backend/pyproject.toml` and added the required dependencies, including:

- Alembic
- GeoAlchemy2
- SQLAlchemy
- PostgreSQL driver
- FastAPI and other backend dependencies

Installed the project dependencies:

```powershell
python -m pip install -e .
```

Verified Alembic installation:

```powershell
alembic --version
```

Installed GeoAlchemy2 as well:

```powershell
pip install geoalchemy2
```

GeoAlchemy2 was also added to `pyproject.toml` so that it remains part of the project's declared dependencies.

## 4. Initialized Alembic

From the `backend` directory, initialized Alembic:

```powershell
alembic init alembic
```

This created the Alembic configuration and migration structure.

Important files:

- `backend/alembic.ini`
- `backend/alembic/env.py`
- `backend/alembic/versions/`

## 5. Created SQLAlchemy Models

Created the modular model structure inside:

`backend/app/modules/`

The following modules and their models were created:

| Module | Responsibility |
|---|---|
| users | User accounts and roles |
| shops | Shop profiles and members |
| catalogue | Categories, products and variants |
| inventory | Inventory and stock events |
| sales | Sales records |
| enquiries | Customer enquiries |
| recommendations | Recommendation runs and items |

Also created:

`backend/app/models.py`

This file imports all models so that SQLAlchemy metadata and Alembic can discover all database tables.

**Total application tables: 14**

1. users
2. shops
3. shop_members
4. categories
5. shop_categories
6. products
7. product_variants
8. shop_product_listings
9. inventory
10. inventory_events
11. sales_records
12. enquiries
13. recommendation_runs
14. recommendation_items

## 6. Configured Alembic Metadata

Updated:

`backend/alembic/env.py`

Configured:

- SQLAlchemy `Base.metadata` as Alembic's target metadata.
- Import of all application models.
- Database engine connection.
- Type comparison for schema changes.
- Filtering of external PostGIS tables to prevent Alembic from generating unwanted DROP operations.

## 7. Generated Initial Database Migration

Generated the initial migration using:

```powershell
alembic revision --autogenerate -m "initial_database_schema"
```

Generated migration:

`backend/alembic/versions/236313959e34_initial_database_schema.py`

The migration contains the creation of all 14 application tables, their relationships, indexes and constraints.

### PostgreSQL Extensions

The database uses:

- PostGIS — geographic location support.
- pg_trgm — trigram-based text search indexes.

PostGIS was already available in the database.

Added the following operation to the beginning of the migration's `upgrade()` function:

```python
op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
```

### Spatial Index Configuration

GeoAlchemy2 automatically creates a spatial index by default.

To avoid creating the same index twice, updated the `location` column in:

`backend/app/modules/shops/models.py`

```python
location: Mapped[object] = mapped_column(
    Geography(
        geometry_type="POINT",
        srid=4326,
        spatial_index=False,
    ),
    nullable=False,
)
```

The spatial index is explicitly created by the Alembic migration.

The migration's Geography definition was also updated with `spatial_index=False`.

## 8. Applied the Migration

Applied the initial schema to the BazaarRadar PostgreSQL database:

```powershell
alembic upgrade head
```

Migration completed successfully.

Generated migration revision:

`236313959e34`

## 9. Verified Database Setup

### Verified application tables

Executed the following SQL query:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

Expected application tables: 14.

Additional tables:

- `alembic_version` — tracks the current Alembic migration.
- `spatial_ref_sys` — PostGIS system table.

Total visible tables: 16.

### Verified PostgreSQL extensions

Executed:

```sql
SELECT extname
FROM pg_extension
WHERE extname IN ('postgis', 'pg_trgm');
```

Both extensions were verified successfully.

**Current status: Initial database schema successfully established and verified.**

---

# Part 2 — Setup Instructions for Other Team Members

These steps are for team members setting up BazaarRadar on their own computers.

## Prerequisites

Install the following:

- Git
- Python 3.13
- Docker Desktop
- VS Code (recommended)
- Beekeeper Studio or another PostgreSQL client (optional)

## Step 1 — Clone the Repository

Clone the BazaarRadar GitHub repository:

```powershell
git clone <GITHUB_REPOSITORY_URL>
```

Navigate into the project:

```powershell
cd BazaarRadar
```

Fetch the latest branches:

```powershell
git fetch origin
```

Checkout the database implementation branch:

```powershell
git switch --track origin/feature/database-schema
```

If the branch is already present locally, use:

```powershell
git switch feature/database-schema
```

## Step 2 — Configure Environment Variables

Create your local `.env` file using the project's `.env.example` as a reference.

Use the correct local database configuration.

**Important:**

- Never commit `.env`.
- Never share database passwords through GitHub.
- Each team member should use their own local credentials.

## Step 3 — Start the Database

Make sure Docker Desktop is running.

From the project root directory:

```powershell
docker compose up -d db
```

Verify the container:

```powershell
docker ps
```

The BazaarRadar PostgreSQL database uses the Docker-mapped port configured in the project's Compose file (currently `5433`).

Do not accidentally connect to another local PostgreSQL instance running on port `5432`.

## Step 4 — Install Backend Dependencies

Navigate to the backend:

```powershell
cd backend
```

Install all declared project dependencies:

```powershell
python -m pip install -e .
```

Verify Alembic:

```powershell
alembic --version
```

## Step 5 — Apply the Existing Database Migration

**Important: Do not generate a new initial migration.**

The initial migration is already committed to the repository.

Run:

```powershell
alembic upgrade head
```

This applies the existing migration to your own local database.

## Step 6 — Verify the Database

Check the current migration:

```powershell
alembic current
```

Expected revision:

`236313959e34`

Run the application:

```powershell
uvicorn app.main:app --reload
```

Test:

- `http://127.0.0.1:8000/health`
- `http://127.0.0.1:8000/health/db`

Expected responses:

```json
{
  "status": "ok"
}
```

```json
{
  "status": "ok",
  "database": "connected"
}
```

You can