# BazaarRadar — Local Development Setup

## 1. Docker Setup

I created the initial `docker-compose.yml` file to configure our PostgreSQL + PostGIS database.

### Important points
- Everyone must have Docker Desktop installed and running.
- We do not push `.env` files to GitHub because they contain private credentials.
- Everyone can see `.env.example` files in the repository.
- Each developer must create their own local `.env` files.

### Step 1: Start Docker Desktop

Open Docker Desktop and make sure Docker Engine is running.

You can check the existing containers using:

```powershell
docker compose ps
```

### Step 2: Start the database container

From the project root directory, run:

```powershell
docker compose up -d
```

On the first run, Docker will download the required PostgreSQL + PostGIS image and create the database container.

`-d` means running the container in detached mode (in the background).

### Step 3: Verify the Docker image

Run:

```powershell
docker images
```

You should see the PostgreSQL + PostGIS image.

You can also check Docker Desktop → Images.

### Step 4: Verify the container

Run:

```powershell
docker compose ps -a
```

You should see the database container named:

`bazaar_radar_db`

You can also check Docker Desktop → Containers and Volumes.

Make sure the database container is running and its health status eventually becomes `healthy`.

**Note:** Our current local configuration uses host port `5433` and container port `5432`. If port `5433` is occupied on your machine, change `POSTGRES_PORT` in your root `.env` to another available port.

---

## 2. Backend Setup

### Step 1: Open the backend directory

```powershell
cd backend
```

### Step 2: Install Python dependencies

Run:

```powershell
python -m pip install -e .
```

Wait until all required dependencies are installed.

This installs the backend project and its dependencies from `pyproject.toml`.

### Step 3: Create backend environment file

Inside the `backend` directory:

1. Copy `.env.example`.
2. Rename the copy to `.env`.
3. Configure your database credentials.

The database name, username and password must match the values in the root `.env` file.

Keep `POSTGRES_HOST=localhost` and use the same host port configured in the root `.env`.

### Step 4: Generate your SECRET_KEY

Every developer should generate their own secret key.

Run:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Copy the generated output into `backend/.env`:

```env
SECRET_KEY=paste-your-generated-key-here
```

Do not share or push your secret key to GitHub.

---

## 3. Test Database Connection

Make sure the Docker database container is running and healthy.

From the backend directory, run:

```powershell
python test_db.py
```

Expected output should contain:

- Database connection successful!
- PostgreSQL version
- PostGIS version

If you see these details without errors, your local backend can successfully connect to the PostgreSQL + PostGIS database.

---

## 4. Important Commands

| Command | Purpose |
|---|---|
| `docker compose up -d` | Start database container |
| `docker compose ps` | Check running containers |
| `docker compose ps -a` | Check all containers, including stopped ones |
| `docker images` | List downloaded Docker images |
| `docker compose logs db` | View database logs |
| `docker compose stop` | Stop containers without deleting them |
| `docker compose start` | Start previously stopped containers |

**Important:** Never run `docker compose down -v` casually. The `-v` option can delete the database volume and its stored data.

---

## Setup Complete!

Once all the above steps work, your local BazaarRadar development environment is ready.

Each developer has their own local PostgreSQL database container and private environment files. We share the project code through GitHub, not database passwords or local database data.