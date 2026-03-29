# ኢትዮ ትሬድ (Ethio Trade)

An Ethiopian-themed paper trading platform for learning to trade with fake money.

## Features

- 📈 Real-time simulated market for 15 Ethiopian companies
- 💰 Start with 100,000 Birr virtual currency
- 📊 Interactive candlestick charts with multiple time views
- 🏆 Leaderboard and rewards system
- 📚 Educational tooltips for trading concepts
- 🎨 Ethiopian flag-themed modern UI

## Tech Stack

### Frontend
- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- Recharts for charts
- Socket.io-client for real-time updates

### Backend
- FastAPI (Python 3.11+)
- SQLAlchemy (async ORM)
- Alembic (migrations)
- WebSockets for live price feeds
- PostgreSQL

## Getting Started

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for local development)
- Python 3.11+ (for local development)

### Quick Start with Docker

```bash
# Clone the repository
git clone <repo-url>
cd ethio-trade

# Start all services
docker-compose up -d

# Run database migrations
docker-compose exec backend alembic upgrade head

# Seed initial data
docker-compose exec backend python -m app.seed
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

### Local Development

#### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Environment Variables

Create `.env` files in both `backend/` and `frontend/` directories:

### Backend .env
```
DATABASE_URL=postgresql+asyncpg://ethio:ethio123@localhost:5432/ethiotrade
SECRET_KEY=your-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

### Frontend .env.local
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

## Ethiopian Companies Simulated

1. Ethio Telecom - Telecommunications
2. Ethiopian Airlines - Aviation
3. Dashen Bank - Banking
4. Awash Bank - Banking
5. BGI Ethiopia - Beverages
6. Habesha Breweries - Beverages
7. Anbessa Shoe - Manufacturing
8. East African Bottling - Beverages
9. Unified Fabrics - Textiles
10. Buna Bank - Banking
11. Zemen Bank - Banking
12. Nyala Insurance - Insurance
13. Lucy Electric - Manufacturing
14. Ethio Cement - Construction
15. Addis Pharmaceutical - Healthcare

## Rewards System

- 🎁 5,000 Birr signup bonus
- 💪 5,000 Birr for first profitable trade
- 🔥 10,000 Birr for 3-day trading streak

## Penalties

- ⚠️ -2,000 Birr for panic selling (selling within 1 minute of purchase)
- 🚨 Warning for over-concentration (>50% in one stock)

## License

MIT
