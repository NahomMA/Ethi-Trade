import axios from 'axios';
import type {
  User,
  Company,
  Trade,
  PortfolioSummary,
  PriceHistory,
  LeaderboardEntry,
  AuthResponse,
} from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Auth
export const register = async (
  email: string,
  password: string,
  full_name: string
): Promise<AuthResponse> => {
  const response = await api.post('/api/v1/auth/register', {
    email,
    password,
    full_name,
  });
  return response.data;
};

export const login = async (email: string, password: string): Promise<AuthResponse> => {
  const response = await api.post('/api/v1/auth/login', { email, password });
  return response.data;
};

// Companies
export const getCompanies = async (): Promise<Company[]> => {
  const response = await api.get('/api/v1/companies/');
  return response.data;
};

export const getCompany = async (id: number): Promise<Company> => {
  const response = await api.get(`/api/v1/companies/${id}`);
  return response.data;
};

export const getPriceHistory = async (
  companyId: number,
  period: '1D' | '1W' | '1M' = '1D'
): Promise<PriceHistory[]> => {
  const response = await api.get(`/api/v1/companies/${companyId}/history`, {
    params: { period },
  });
  return response.data;
};

// Trades
export const createTrade = async (
  company_id: number,
  trade_type: 'buy' | 'sell',
  quantity: number
): Promise<Trade> => {
  const response = await api.post('/api/v1/trades/', {
    company_id,
    trade_type,
    quantity,
  });
  return response.data;
};

export const getTrades = async (limit: number = 50): Promise<Trade[]> => {
  const response = await api.get('/api/v1/trades/', { params: { limit } });
  return response.data;
};

// Portfolio
export const getPortfolio = async (): Promise<PortfolioSummary> => {
  const response = await api.get('/api/v1/portfolio/');
  return response.data;
};

// User
export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get('/api/v1/users/me');
  return response.data;
};

export const getLeaderboard = async (limit: number = 10): Promise<LeaderboardEntry[]> => {
  const response = await api.get('/api/v1/users/leaderboard', { params: { limit } });
  return response.data;
};

export default api;
