from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean
from sqlalchemy.sql import func
from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    balance = Column(Float, default=100000.0)  # Starting with 100,000 Birr
    total_rewards = Column(Float, default=0.0)
    total_penalties = Column(Float, default=0.0)
    trade_streak = Column(Integer, default=0)
    last_trade_date = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Reward flags
    has_signup_bonus = Column(Boolean, default=False)
    has_first_profit_bonus = Column(Boolean, default=False)
    has_streak_bonus = Column(Boolean, default=False)
