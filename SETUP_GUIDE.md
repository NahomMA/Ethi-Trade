# Ethio Trade Setup Guide

## Prerequisites

1. **Docker & Docker Compose** - Required to run all services
   - [Install Docker](https://docs.docker.com/get-docker/)
   - [Install Docker Compose](https://docs.docker.com/compose/install/)

2. **Git** - To clone the repository
   - [Install Git](https://git-scm.com/downloads)

## Quick Start (Recommended)

Run the automated setup script:

```bash
./setup.sh
```

This script will:
1. Check if Docker and Docker Compose are installed
2. Create environment files from examples
3. Build Docker containers
4. Start all services (PostgreSQL, Backend, Frontend)
5. Run database migrations
6. Seed initial company data

## Manual Setup

If you prefer to set up manually or the script doesn't work:

### 1. Create Environment Files

**Backend (.env)**
```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` and update if needed:
```env
DATABASE_URL=postgresql+asyncpg://ethio:ethio123@postgres:5432/ethiotrade
SECRET_KEY=your-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
CORS_ORIGINS=http://localhost:3000
```

**Frontend (.env.local)**
```bash
cat > frontend/.env.local <<EOL
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
EOL
```

### 2. Build and Start Services

```bash
docker-compose up -d
```

Wait for PostgreSQL to be ready (about 10 seconds), then:

### 3. Run Database Migrations

```bash
docker-compose exec backend alembic upgrade head
```

### 4. Seed the Database

```bash
docker-compose exec backend python -m app.seed
```

## Accessing the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

## First Steps

1. Open http://localhost:3000
2. Click "Register here" to create an account
3. Fill in your details (you'll start with 100,000 Birr)
4. Explore the market, make trades, and build your portfolio!

## Common Commands

### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
```

### Stop Services
```bash
docker-compose down
```

### Restart Services
```bash
docker-compose restart
```

### Access Backend Shell
```bash
docker-compose exec backend bash
```

### Access Database
```bash
docker-compose exec postgres psql -U ethio -d ethiotrade
```

## Local Development (Without Docker)

If you want to run services locally for development:

### Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run migrations
alembic upgrade head

# Seed database
python -m app.seed

# Start server
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Make sure PostgreSQL is running locally and update the DATABASE_URL in backend/.env accordingly.

## Troubleshooting

### Port Already in Use

If ports 3000, 5432, or 8000 are already in use:

1. Stop the conflicting service
2. Or modify `docker-compose.yml` to use different ports:
   ```yaml
   ports:
     - "3001:3000"  # Frontend
     - "8001:8000"  # Backend
     - "5433:5432"  # PostgreSQL
   ```

### Database Connection Issues

If migrations fail or backend can't connect to the database:

1. Ensure PostgreSQL container is healthy:
   ```bash
   docker-compose ps
   ```

2. Restart the services:
   ```bash
   docker-compose down
   docker-compose up -d
   ```

3. Wait 10-15 seconds before running migrations

### Frontend Build Errors

If you see TypeScript or build errors:

1. Clear Next.js cache:
   ```bash
   docker-compose exec frontend rm -rf .next
   docker-compose restart frontend
   ```

2. Reinstall dependencies:
   ```bash
   docker-compose exec frontend npm install
   ```

### Seed Script Fails

If the seed script says companies already exist:

1. This is normal - the database is already seeded
2. To reset the database:
   ```bash
   docker-compose down -v  # Removes volumes
   docker-compose up -d
   # Then run migrations and seed again
   ```

## Support

For issues or questions:
- Check the logs: `docker-compose logs -f`
- Ensure all services are running: `docker-compose ps`
- Restart services: `docker-compose restart`

## Next Steps

Once everything is running:

1. **Register an account** to get your 100,000 Birr starting balance
2. **Explore the market** to see all 15 Ethiopian companies
3. **Make your first trade** - buy some shares
4. **Build your portfolio** and track your performance
5. **Compete on the leaderboard** with other traders
6. **Learn trading concepts** through educational tooltips

Happy Trading! 📈🇪🇹
