from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from typing import List
from datetime import datetime, timedelta, timezone
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.company import Company
from app.models.trade import Trade, TradeType
from app.models.portfolio import Portfolio
from app.models.reward import Reward
from app.schemas.trade import TradeCreate, TradeResponse

router = APIRouter(prefix="/api/v1/trades", tags=["trades"])


@router.post("/", response_model=TradeResponse, status_code=status.HTTP_201_CREATED)
async def create_trade(
    trade_data: TradeCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Get company
    result = await db.execute(select(Company).where(Company.id == trade_data.company_id))
    company = result.scalar_one_or_none()

    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company not found"
        )

    current_price = company.current_price
    total_amount = current_price * trade_data.quantity

    if trade_data.trade_type == TradeType.buy:
        # Check if user has enough balance
        if current_user.balance < total_amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Insufficient balance"
            )

        # Deduct balance
        current_user.balance -= total_amount

        # Update or create portfolio entry
        portfolio_result = await db.execute(
            select(Portfolio).where(
                Portfolio.user_id == current_user.id,
                Portfolio.company_id == company.id
            )
        )
        portfolio = portfolio_result.scalar_one_or_none()

        if portfolio:
            # Update average buy price
            total_shares = portfolio.quantity + trade_data.quantity
            total_cost = (portfolio.average_buy_price * portfolio.quantity) + total_amount
            portfolio.average_buy_price = total_cost / total_shares
            portfolio.quantity = total_shares
        else:
            # Create new portfolio entry
            portfolio = Portfolio(
                user_id=current_user.id,
                company_id=company.id,
                quantity=trade_data.quantity,
                average_buy_price=current_price
            )
            db.add(portfolio)

    else:  # SELL
        # Check if user has enough shares
        portfolio_result = await db.execute(
            select(Portfolio).where(
                Portfolio.user_id == current_user.id,
                Portfolio.company_id == company.id
            )
        )
        portfolio = portfolio_result.scalar_one_or_none()

        if not portfolio or portfolio.quantity < trade_data.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Insufficient shares"
            )

        # Check for panic sell (selling within 1 minute of last buy)
        last_buy_result = await db.execute(
            select(Trade)
            .where(
                Trade.user_id == current_user.id,
                Trade.company_id == company.id,
                Trade.trade_type == TradeType.buy
            )
            .order_by(desc(Trade.created_at))
            .limit(1)
        )
        last_buy = last_buy_result.scalar_one_or_none()

        if last_buy and (datetime.now(timezone.utc) - last_buy.created_at) < timedelta(minutes=1):
            # Apply panic sell penalty
            penalty = 2000.0
            current_user.balance -= penalty
            current_user.total_penalties += penalty

            # Record penalty
            penalty_record = Reward(
                user_id=current_user.id,
                reward_type="panic_sell_penalty",
                amount=-penalty,
                description="Panic sell penalty (sold within 1 minute)"
            )
            db.add(penalty_record)

        # Add balance
        current_user.balance += total_amount

        # Update portfolio
        portfolio.quantity -= trade_data.quantity
        if portfolio.quantity == 0:
            await db.delete(portfolio)

    # Create trade record
    trade = Trade(
        user_id=current_user.id,
        company_id=company.id,
        trade_type=trade_data.trade_type,
        quantity=trade_data.quantity,
        price=current_price,
        total_amount=total_amount
    )

    db.add(trade)

    # Update user's last trade date for streak tracking
    current_user.last_trade_date = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(trade)

    return TradeResponse.from_orm(trade)


@router.get("/", response_model=List[TradeResponse])
async def get_trades(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    limit: int = 50
):
    result = await db.execute(
        select(Trade)
        .where(Trade.user_id == current_user.id)
        .order_by(desc(Trade.created_at))
        .limit(limit)
    )

    trades = result.scalars().all()
    return [TradeResponse.from_orm(trade) for trade in trades]
