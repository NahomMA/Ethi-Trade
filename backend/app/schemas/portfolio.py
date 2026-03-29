from pydantic import BaseModel
from typing import List


class PortfolioResponse(BaseModel):
    id: int
    company_id: int
    company_symbol: str
    company_name: str
    quantity: int
    average_buy_price: float
    current_price: float
    total_value: float
    unrealized_pnl: float
    unrealized_pnl_percent: float

    class Config:
        from_attributes = True


class PortfolioSummary(BaseModel):
    total_value: float
    cash_balance: float
    total_invested: float
    total_pnl: float
    total_pnl_percent: float
    holdings: List[PortfolioResponse]
