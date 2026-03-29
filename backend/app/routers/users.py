from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from typing import List
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.portfolio import Portfolio
from app.models.company import Company
from app.schemas.user import UserResponse
from pydantic import BaseModel

router = APIRouter(prefix="/api/v1/users", tags=["users"])


class LeaderboardEntry(BaseModel):
    rank: int
    user_id: int
    full_name: str
    total_value: float
    total_pnl: float
    total_pnl_percent: float


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    return UserResponse.from_orm(current_user)


@router.get("/leaderboard", response_model=List[LeaderboardEntry])
async def get_leaderboard(
    db: AsyncSession = Depends(get_db),
    limit: int = 10
):
    # Get all users with their portfolio values
    users_result = await db.execute(select(User).where(User.is_active == True))
    users = users_result.scalars().all()

    leaderboard = []

    for user in users:
        # Calculate portfolio value
        portfolio_result = await db.execute(
            select(Portfolio, Company)
            .join(Company, Portfolio.company_id == Company.id)
            .where(Portfolio.user_id == user.id, Portfolio.quantity > 0)
        )

        holdings = portfolio_result.all()
        total_invested = 0.0
        total_current_value = 0.0

        for portfolio, company in holdings:
            total_invested += portfolio.quantity * portfolio.average_buy_price
            total_current_value += portfolio.quantity * company.current_price

        total_value = total_current_value + user.balance
        total_pnl = total_current_value - total_invested
        total_pnl_percent = (total_pnl / total_invested * 100) if total_invested > 0 else 0

        leaderboard.append({
            "user_id": user.id,
            "full_name": user.full_name,
            "total_value": total_value,
            "total_pnl": total_pnl,
            "total_pnl_percent": total_pnl_percent
        })

    # Sort by total value
    leaderboard.sort(key=lambda x: x["total_value"], reverse=True)

    # Add rank
    return [
        LeaderboardEntry(rank=idx + 1, **entry)
        for idx, entry in enumerate(leaderboard[:limit])
    ]
