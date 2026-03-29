import asyncio
import random
from datetime import datetime, timedelta
from sqlalchemy import select
from app.core.database import async_session_maker
from app.models.company import Company
from app.models.price_history import PriceHistory


class PriceSimulator:
    def __init__(self):
        self.running = False
        self.price_cache = {}

    async def start(self):
        """Start the price simulation loop"""
        self.running = True
        while self.running:
            try:
                await self.update_prices()
                await asyncio.sleep(5)  # Update every 5 seconds
            except Exception as e:
                print(f"Error in price simulator: {e}")
                await asyncio.sleep(5)

    async def update_prices(self):
        """Update all company prices using random walk with mean reversion"""
        async with async_session_maker() as db:
            result = await db.execute(select(Company))
            companies = result.scalars().all()

            for company in companies:
                # Random walk with mean reversion
                volatility = 0.002  # 0.2% volatility
                mean_reversion = 0.0001
                target_price = company.previous_close

                # Random change
                change = random.gauss(0, volatility)

                # Mean reversion component
                if company.current_price > target_price:
                    change -= mean_reversion
                elif company.current_price < target_price:
                    change += mean_reversion

                # Apply change
                new_price = company.current_price * (1 + change)
                new_price = max(new_price, 1.0)  # Minimum price of 1 Birr

                # Update company price
                company.current_price = round(new_price, 2)

                # Cache for WebSocket updates
                self.price_cache[company.id] = {
                    "id": company.id,
                    "symbol": company.symbol,
                    "price": company.current_price,
                    "change": round(((company.current_price - company.previous_close) / company.previous_close) * 100, 2)
                }

            await db.commit()

    async def save_price_history(self):
        """Save price snapshots to history (called periodically)"""
        async with async_session_maker() as db:
            result = await db.execute(select(Company))
            companies = result.scalars().all()

            now = datetime.utcnow()

            for company in companies:
                # Create a candlestick record
                # For simplicity, using current price as OHLC
                price_record = PriceHistory(
                    company_id=company.id,
                    open_price=company.current_price,
                    high_price=company.current_price * 1.001,
                    low_price=company.current_price * 0.999,
                    close_price=company.current_price,
                    volume=random.randint(1000, 10000),
                    timestamp=now
                )
                db.add(price_record)

            await db.commit()

    async def get_current_prices(self):
        """Get current prices for all companies"""
        return list(self.price_cache.values())
