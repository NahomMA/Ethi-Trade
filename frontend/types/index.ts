export interface User {
  id: number;
  email: string;
  full_name: string;
  balance: number;
  total_rewards: number;
  total_penalties: number;
  trade_streak: number;
  created_at: string;
}

export interface Company {
  id: number;
  symbol: string;
  name: string;
  sector: string;
  current_price: number;
  previous_close: number;
  market_cap: number;
  pe_ratio: number | null;
  description: string | null;
  change_percent: number;
}

export interface Trade {
  id: number;
  user_id: number;
  company_id: number;
  trade_type: 'buy' | 'sell';
  quantity: number;
  price: number;
  total_amount: number;
  created_at: string;
}

export interface PortfolioHolding {
  id: number;
  company_id: number;
  company_symbol: string;
  company_name: string;
  quantity: number;
  average_buy_price: number;
  current_price: number;
  total_value: number;
  unrealized_pnl: number;
  unrealized_pnl_percent: number;
}

export interface PortfolioSummary {
  total_value: number;
  cash_balance: number;
  total_invested: number;
  total_pnl: number;
  total_pnl_percent: number;
  holdings: PortfolioHolding[];
}

export interface PriceHistory {
  timestamp: string;
  open_price: number;
  high_price: number;
  low_price: number;
  close_price: number;
  volume: number;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: number;
  full_name: string;
  total_value: number;
  total_pnl: number;
  total_pnl_percent: number;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}
