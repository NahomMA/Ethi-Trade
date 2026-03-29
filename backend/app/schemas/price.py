from pydantic import BaseModel
from datetime import datetime


class PriceHistoryResponse(BaseModel):
    timestamp: datetime
    open_price: float
    high_price: float
    low_price: float
    close_price: float
    volume: int

    class Config:
        from_attributes = True
