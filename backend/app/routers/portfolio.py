from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.portfolio import Portfolio
from app.models.company import Company
from app.schemas.portfolio import PortfolioResponse, PortfolioSummary

router = APIRouter(prefix="/api/v1/portfolio", tags=["portfolio"])


@router.get("/", response_model=PortfolioSummary)
async def get_portfolio(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Get all portfolio holdings
    result = await db.execute(
        select(Portfolio, Company)
        .join(Company, Portfolio.company_id == Company.id)
        .where(Portfolio.user_id == current_user.id, Portfolio.quantity > 0)
    )

    holdings_data = result.all()
    holdings = []
    total_value = 0.0
    total_invested = 0.0

    for portfolio, company in holdings_data:
        current_value = portfolio.quantity * company.current_price
        invested_value = portfolio.quantity * portfolio.average_buy_price
        unrealized_pnl = current_value - invested_value
        unrealized_pnl_percent = (unrealized_pnl / invested_value * 100) if invested_value > 0 else 0

        holdings.append(PortfolioResponse(
            id=portfolio.id,
            company_id=company.id,
            company_symbol=company.symbol,
            company_name=company.name,
            quantity=portfolio.quantity,
            average_buy_price=portfolio.average_buy_price,
            current_price=company.current_price,
            total_value=current_value,
            unrealized_pnl=unrealized_pnl,
            unrealized_pnl_percent=unrealized_pnl_percent
        ))

        total_value += current_value
        total_invested += invested_value

    total_portfolio_value = total_value + current_user.balance
    total_pnl = total_value - total_invested
    total_pnl_percent = (total_pnl / total_invested * 100) if total_invested > 0 else 0

    return PortfolioSummary(
        total_value=total_portfolio_value,
        cash_balance=current_user.balance,
        total_invested=total_invested,
        total_pnl=total_pnl,
        total_pnl_percent=total_pnl_percent,
        holdings=holdings
    )
