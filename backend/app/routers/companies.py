from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from app.core.database import get_db
from app.models.company import Company
from app.models.price_history import PriceHistory
from app.schemas.company import CompanyResponse
from app.schemas.price import PriceHistoryResponse
from datetime import datetime, timedelta

router = APIRouter(prefix="/api/v1/companies", tags=["companies"])


@router.get("/", response_model=List[CompanyResponse])
async def get_all_companies(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Company))
    companies = result.scalars().all()

    return [
        CompanyResponse(
            id=company.id,
            symbol=company.symbol,
            name=company.name,
            sector=company.sector,
            current_price=company.current_price,
            previous_close=company.previous_close,
            market_cap=company.market_cap,
            pe_ratio=company.pe_ratio,
            description=company.description,
            change_percent=((company.current_price - company.previous_close) / company.previous_close * 100) if company.previous_close else 0
        )
        for company in companies
    ]


@router.get("/{company_id}", response_model=CompanyResponse)
async def get_company(company_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Company).where(Company.id == company_id))
    company = result.scalar_one_or_none()

    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company not found"
        )

    return CompanyResponse(
        id=company.id,
        symbol=company.symbol,
        name=company.name,
        sector=company.sector,
        current_price=company.current_price,
        previous_close=company.previous_close,
        market_cap=company.market_cap,
        pe_ratio=company.pe_ratio,
        description=company.description,
        change_percent=((company.current_price - company.previous_close) / company.previous_close * 100) if company.previous_close else 0
    )


@router.get("/{company_id}/history", response_model=List[PriceHistoryResponse])
async def get_price_history(
    company_id: int,
    period: str = "1D",  # 1D, 1W, 1M
    db: AsyncSession = Depends(get_db)
):
    # Calculate time range
    now = datetime.utcnow()
    if period == "1D":
        start_time = now - timedelta(days=1)
    elif period == "1W":
        start_time = now - timedelta(weeks=1)
    elif period == "1M":
        start_time = now - timedelta(days=30)
    else:
        start_time = now - timedelta(days=1)

    result = await db.execute(
        select(PriceHistory)
        .where(
            PriceHistory.company_id == company_id,
            PriceHistory.timestamp >= start_time
        )
        .order_by(PriceHistory.timestamp.asc())
    )

    history = result.scalars().all()
    return [PriceHistoryResponse.from_orm(h) for h in history]
