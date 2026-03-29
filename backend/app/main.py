from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.routers import auth, companies, trades, portfolio, users
from app.services.price_simulator import PriceSimulator
import asyncio
import json

app = FastAPI(
    title="Ethio Trade API",
    description="Ethiopian-themed paper trading platform",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(companies.router)
app.include_router(trades.router)
app.include_router(portfolio.router)
app.include_router(users.router)

# Price simulator instance
price_simulator = PriceSimulator()


@app.on_event("startup")
async def startup_event():
    """Start the price simulation on startup"""
    asyncio.create_task(price_simulator.start())


@app.get("/")
async def root():
    return {
        "message": "Welcome to Ethio Trade API",
        "docs": "/docs",
        "version": "1.0.0"
    }


@app.get("/api/v1/health")
async def health_check():
    return {"status": "healthy"}


class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except:
                pass


manager = ConnectionManager()


@app.websocket("/ws/prices")
async def websocket_prices(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Send price updates every 2 seconds
            prices = await price_simulator.get_current_prices()
            await websocket.send_json({
                "type": "price_update",
                "data": prices
            })
            await asyncio.sleep(2)
    except WebSocketDisconnect:
        manager.disconnect(websocket)
