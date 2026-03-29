'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import StockCard from '@/components/ui/StockCard';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { getCompanies, getCurrentUser, getPortfolio, getLeaderboard } from '@/lib/api';
import { Company, User, PortfolioSummary, LeaderboardEntry } from '@/types';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { wsClient } from '@/lib/websocket';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioSummary | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/auth/login');
      return;
    }

    loadData();
    connectWebSocket();

    return () => {
      wsClient.disconnect();
    };
  }, [router]);

  const loadData = async () => {
    try {
      const [userData, companiesData, portfolioData, leaderboardData] = await Promise.all([
        getCurrentUser(),
        getCompanies(),
        getPortfolio(),
        getLeaderboard(5),
      ]);

      setUser(userData);
      setCompanies(companiesData);
      setPortfolio(portfolioData);
      setLeaderboard(leaderboardData);
    } catch (error) {
      console.error('Error loading data:', error);
      localStorage.removeItem('token');
      router.push('/auth/login');
    } finally {
      setLoading(false);
    }
  };

  const connectWebSocket = () => {
    wsClient.connect((prices) => {
      setCompanies((prev) => {
        const updated = [...prev];
        prices.forEach((priceUpdate: any) => {
          const index = updated.findIndex((c) => c.id === priceUpdate.id);
          if (index !== -1) {
            updated[index] = {
              ...updated[index],
              current_price: priceUpdate.price,
              change_percent: priceUpdate.change,
            };
          }
        });
        return updated;
      });
    });
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  const topGainers = [...companies]
    .sort((a, b) => b.change_percent - a.change_percent)
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar user={user || undefined} />

      <div className="container mx-auto px-4 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">
            Welcome back, {user?.full_name.split(' ')[0]}! 👋
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Here's what's happening with your portfolio today.
          </p>
        </div>

        {/* Portfolio Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Value</p>
            <p className="text-2xl font-bold">{formatCurrency(portfolio?.total_value || 0)}</p>
          </div>

          <div className="card">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Cash Balance</p>
            <p className="text-2xl font-bold text-ethiopian-green">
              {formatCurrency(portfolio?.cash_balance || 0)}
            </p>
          </div>

          <div className="card">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total P&L</p>
            <p
              className={`text-2xl font-bold ${
                (portfolio?.total_pnl || 0) >= 0 ? 'text-ethiopian-green' : 'text-ethiopian-red'
              }`}
            >
              {formatCurrency(portfolio?.total_pnl || 0)}
            </p>
          </div>

          <div className="card">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Return</p>
            <p
              className={`text-2xl font-bold ${
                (portfolio?.total_pnl_percent || 0) >= 0
                  ? 'text-ethiopian-green'
                  : 'text-ethiopian-red'
              }`}
            >
              {formatPercent(portfolio?.total_pnl_percent || 0)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Top Gainers */}
          <div className="lg:col-span-2">
            <h2 className="text-2xl font-bold mb-4">Top Gainers Today</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {topGainers.map((company) => (
                <StockCard key={company.id} company={company} />
              ))}
            </div>
          </div>

          {/* Leaderboard */}
          <div>
            <h2 className="text-2xl font-bold mb-4">Leaderboard</h2>
            <div className="card">
              <div className="space-y-4">
                {leaderboard.map((entry) => (
                  <div
                    key={entry.user_id}
                    className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-700 last:border-0"
                  >
                    <div className="flex items-center space-x-3">
                      <span className="text-2xl font-bold text-gray-400">#{entry.rank}</span>
                      <div>
                        <p className="font-semibold">{entry.full_name}</p>
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                          {formatCurrency(entry.total_value)}
                        </p>
                      </div>
                    </div>
                    <p
                      className={`text-sm font-semibold ${
                        entry.total_pnl >= 0 ? 'text-ethiopian-green' : 'text-ethiopian-red'
                      }`}
                    >
                      {formatPercent(entry.total_pnl_percent)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
