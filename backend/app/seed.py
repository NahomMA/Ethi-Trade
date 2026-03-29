import asyncio
from datetime import datetime, timedelta
import random
from sqlalchemy import select
from app.core.database import async_session_maker
from app.models.company import Company
from app.models.price_history import PriceHistory


ETHIOPIAN_COMPANIES = [
    {
        "symbol": "ETHTEL",
        "name": "Ethio Telecom",
        "sector": "Telecommunications",
        "initial_price": 850.0,
        "market_cap": 45000000000,
        "pe_ratio": 15.2,
        "description": "Ethiopia's leading telecommunications provider"
    },
    {
        "symbol": "ETHAIR",
        "name": "Ethiopian Airlines",
        "sector": "Aviation",
        "initial_price": 1250.0,
        "market_cap": 38000000000,
        "pe_ratio": 18.5,
        "description": "Africa's largest airline group"
    },
    {
        "symbol": "DASH",
        "name": "Dashen Bank",
        "sector": "Banking",
        "initial_price": 420.0,
        "market_cap": 12000000000,
        "pe_ratio": 12.8,
        "description": "One of Ethiopia's leading private banks"
    },
    {
        "symbol": "AWASH",
        "name": "Awash Bank",
        "sector": "Banking",
        "initial_price": 380.0,
        "market_cap": 10500000000,
        "pe_ratio": 11.5,
        "description": "Pioneering private bank in Ethiopia"
    },
    {
        "symbol": "BGI",
        "name": "BGI Ethiopia",
        "sector": "Beverages",
        "initial_price": 560.0,
        "market_cap": 8500000000,
        "pe_ratio": 16.3,
        "description": "Leading beverage manufacturer"
    },
    {
        "symbol": "HABBREW",
        "name": "Habesha Breweries",
        "sector": "Beverages",
        "initial_price": 340.0,
        "market_cap": 5200000000,
        "pe_ratio": 14.7,
        "description": "Ethiopian brewery company"
    },
    {
        "symbol": "ANBES",
        "name": "Anbessa Shoe",
        "sector": "Manufacturing",
        "initial_price": 180.0,
        "market_cap": 2800000000,
        "pe_ratio": 9.2,
        "description": "Footwear manufacturing company"
    },
    {
        "symbol": "EABC",
        "name": "East African Bottling",
        "sector": "Beverages",
        "initial_price": 720.0,
        "market_cap": 15000000000,
        "pe_ratio": 19.8,
        "description": "Coca-Cola bottler in Ethiopia"
    },
    {
        "symbol": "UNIFAB",
        "name": "Unified Fabrics",
        "sector": "Textiles",
        "initial_price": 220.0,
        "market_cap": 3500000000,
        "pe_ratio": 10.5,
        "description": "Textile manufacturing company"
    },
    {
        "symbol": "BUNA",
        "name": "Buna Bank",
        "sector": "Banking",
        "initial_price": 295.0,
        "market_cap": 7800000000,
        "pe_ratio": 13.2,
        "description": "Private commercial bank"
    },
    {
        "symbol": "ZEMEN",
        "name": "Zemen Bank",
        "sector": "Banking",
        "initial_price": 310.0,
        "market_cap": 6200000000,
        "pe_ratio": 12.1,
        "description": "Modern private bank in Ethiopia"
    },
    {
        "symbol": "NYALA",
        "name": "Nyala Insurance",
        "sector": "Insurance",
        "initial_price": 275.0,
        "market_cap": 4100000000,
        "pe_ratio": 11.8,
        "description": "Leading insurance company"
    },
    {
        "symbol": "LUCY",
        "name": "Lucy Electric",
        "sector": "Manufacturing",
        "initial_price": 450.0,
        "market_cap": 6700000000,
        "pe_ratio": 15.9,
        "description": "Electrical equipment manufacturer"
    },
    {
        "symbol": "ETHCEM",
        "name": "Ethio Cement",
        "sector": "Construction",
        "initial_price": 520.0,
        "market_cap": 9200000000,
        "pe_ratio": 14.3,
        "description": "Cement manufacturing company"
    },
    {
        "symbol": "ADDPH",
        "name": "Addis Pharmaceutical",
        "sector": "Healthcare",
        "initial_price": 390.0,
        "market_cap": 5800000000,
        "pe_ratio": 17.2,
        "description": "Pharmaceutical manufacturing company"
    }
]


async def seed_companies():
    """Seed the database with Ethiopian companies"""
    async with async_session_maker() as db:
        # Check if companies already exist
        result = await db.execute(select(Company))
        existing = result.scalar_one_or_none()

        if existing:
            print("Companies already seeded. Skipping...")
            return

        print("Seeding companies...")

        for company_data in ETHIOPIAN_COMPANIES:
            company = Company(
                symbol=company_data["symbol"],
                name=company_data["name"],
                sector=company_data["sector"],
                current_price=company_data["initial_price"],
                previous_close=company_data["initial_price"],
                market_cap=company_data["market_cap"],
                pe_ratio=company_data["pe_ratio"],
                description=company_data["description"]
            )
            db.add(company)

        await db.commit()
        print(f"Seeded {len(ETHIOPIAN_COMPANIES)} companies")


async def seed_price_history():
    """Generate historical price data for the past 30 days"""
    async with async_session_maker() as db:
        result = await db.execute(select(Company))
        companies = result.scalars().all()

        print("Generating price history...")

        now = datetime.utcnow()
        days = 30

        for company in companies:
            price = company.current_price

            # Generate data for each hour of the past 30 days
            for day in range(days):
                for hour in range(0, 24, 4):  # Every 4 hours
                    timestamp = now - timedelta(days=days - day, hours=24 - hour)

                    # Random walk
                    change = random.gauss(0, 0.01)  # 1% volatility
                    price = price * (1 + change)
                    price = max(price, 1.0)

                    # Create OHLC data
                    open_price = price
                    high_price = price * random.uniform(1.0, 1.015)
                    low_price = price * random.uniform(0.985, 1.0)
                    close_price = price * random.uniform(0.995, 1.005)

                    price_record = PriceHistory(
                        company_id=company.id,
                        open_price=round(open_price, 2),
                        high_price=round(high_price, 2),
                        low_price=round(low_price, 2),
                        close_price=round(close_price, 2),
                        volume=random.randint(1000, 50000),
                        timestamp=timestamp
                    )
                    db.add(price_record)

        await db.commit()
        print(f"Generated price history for {len(companies)} companies")


async def main():
    """Main seed function"""
    print("Starting database seeding...")
    await seed_companies()
    await seed_price_history()
    print("Seeding complete!")


if __name__ == "__main__":
    asyncio.run(main())
