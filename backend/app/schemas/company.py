from pydantic import BaseModel
from typing import Optional


class CompanyResponse(BaseModel):
    id: int
    symbol: str
    name: str
    sector: str
    current_price: float
    previous_close: float
    market_cap: float
    pe_ratio: Optional[float]
    description: Optional[str]
    change_percent: float

    class Config:
        from_attributes = True

    @property
    def change_percent(self) -> float:
        if self.previous_close == 0:
            return 0.0
        return ((self.current_price - self.previous_close) / self.previous_close) * 100
