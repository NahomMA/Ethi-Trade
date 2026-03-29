from pydantic import BaseModel, Field
from datetime import datetime
from app.models.trade import TradeType


class TradeCreate(BaseModel):
    company_id: int
    trade_type: TradeType
    quantity: int = Field(gt=0)


class TradeResponse(BaseModel):
    id: int
    user_id: int
    company_id: int
    trade_type: TradeType
    quantity: int
    price: float
    total_amount: float
    created_at: datetime

    class Config:
        from_attributes = True
