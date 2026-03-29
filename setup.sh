#!/bin/bash

echo "==================================="
echo "ኢትዮ ትሬድ - Ethio Trade Setup"
echo "==================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${YELLOW}Docker is not installed. Please install Docker first.${NC}"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo -e "${YELLOW}Docker Compose is not installed. Please install Docker Compose first.${NC}"
    exit 1
fi

echo -e "${GREEN}✓${NC} Docker and Docker Compose are installed"
echo ""

# Create backend .env if it doesn't exist
if [ ! -f backend/.env ]; then
    echo "Creating backend/.env file..."
    cp backend/.env.example backend/.env
    echo -e "${GREEN}✓${NC} Created backend/.env"
else
    echo -e "${GREEN}✓${NC} backend/.env already exists"
fi

# Create frontend .env.local if it doesn't exist
if [ ! -f frontend/.env.local ]; then
    echo "Creating frontend/.env.local file..."
    cat > frontend/.env.local <<EOL
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
EOL
    echo -e "${GREEN}✓${NC} Created frontend/.env.local"
else
    echo -e "${GREEN}✓${NC} frontend/.env.local already exists"
fi

echo ""
echo "==================================="
echo "Building Docker containers..."
echo "==================================="
docker-compose build

echo ""
echo "==================================="
echo "Starting services..."
echo "==================================="
docker-compose up -d

echo ""
echo "Waiting for PostgreSQL to be ready..."
sleep 10

echo ""
echo "==================================="
echo "Running database migrations..."
echo "==================================="
docker-compose exec -T backend alembic upgrade head

echo ""
echo "==================================="
echo "Seeding database..."
echo "==================================="
docker-compose exec -T backend python -m app.seed

echo ""
echo -e "${GREEN}==================================="
echo "Setup Complete! 🎉"
echo "===================================${NC}"
echo ""
echo "Your Ethio Trade platform is now running at:"
echo ""
echo -e "  Frontend: ${GREEN}http://localhost:3000${NC}"
echo -e "  Backend API: ${GREEN}http://localhost:8000${NC}"
echo -e "  API Docs: ${GREEN}http://localhost:8000/docs${NC}"
echo ""
echo "To view logs:"
echo "  docker-compose logs -f"
echo ""
echo "To stop the application:"
echo "  docker-compose down"
echo ""
