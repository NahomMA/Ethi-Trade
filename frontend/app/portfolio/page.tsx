'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { getCurrentUser, getPortfolio } from '@/lib/api';
import { User, PortfolioSummary } from '@/types';
import { formatCurrency, formatPercent } from '@/lib/utils';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

const COLORS = ['#078930', '#FCDD09', '#DA121A', '#4A90E2', '#50E3C2', '#F5A623', '#BD10E0', '#B8E986'];

export default function PortfolioPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/auth/login');
      return;
    }

    loadData();
  }, [router]);

  const loadData = async () => {
    try {
      const [userData, portfolioData] = await Promise.all([
        getCurrentUser(),
        getPortfolio(),
      ]);

      setUser(userData);
      setPortfolio(portfolioData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  const pieData = portfolio?.holdings.map((holding) => ({
    name: holding.company_symbol,
    value: holding.total_value,
  })) || [];

  const hasHoldings = portfolio && portfolio.holdings.length > 0;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar user={user || undefined} />

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Portfolio</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Track your holdings and overall performance.
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Value</p>
            <p className="text-2xl font-bold">{formatCurrency(portfolio?.total_value || 0)}</p>
          </div>

          <div className="card">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Invested</p>
            <p className="text-2xl font-bold">{formatCurrency(portfolio?.total_invested || 0)}</p>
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
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Return</p>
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

        {hasHoldings ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Holdings Table */}
            <div className="lg:col-span-2">
              <div className="card">
                <h2 className="text-2xl font-bold mb-6">Holdings</h2>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="text-left py-3 px-2">Company</th>
                        <th className="text-right py-3 px-2">Quantity</th>
                        <th className="text-right py-3 px-2">Avg Price</th>
                        <th className="text-right py-3 px-2">Current</th>
                        <th className="text-right py-3 px-2">Value</th>
                        <th className="text-right py-3 px-2">P&L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {portfolio.holdings.map((holding) => (
                        <tr
                          key={holding.id}
                          className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                        >
                          <td className="py-4 px-2">
                            <Link href={`/market/${holding.company_id}`}>
                              <div className="hover:text-ethiopian-green cursor-pointer">
                                <p className="font-semibold">{holding.company_symbol}</p>
                                <p className="text-xs text-gray-600 dark:text-gray-400">
                                  {holding.company_name}
                                </p>
                              </div>
                            </Link>
                          </td>
                          <td className="text-right py-4 px-2">{holding.quantity}</td>
                          <td className="text-right py-4 px-2">
                            {formatCurrency(holding.average_buy_price)}
                          </td>
                          <td className="text-right py-4 px-2">
                            {formatCurrency(holding.current_price)}
                          </td>
                          <td className="text-right py-4 px-2 font-semibold">
                            {formatCurrency(holding.total_value)}
                          </td>
                          <td className="text-right py-4 px-2">
                            <div
                              className={`font-semibold ${
                                holding.unrealized_pnl >= 0
                                  ? 'text-ethiopian-green'
                                  : 'text-ethiopian-red'
                              }`}
                            >
                              <div>{formatCurrency(holding.unrealized_pnl)}</div>
                              <div className="text-xs">
                                {formatPercent(holding.unrealized_pnl_percent)}
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Allocation Pie Chart */}
            <div>
              <div className="card">
                <h2 className="text-2xl font-bold mb-6">Allocation</h2>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) =>
                        `${name} ${(percent * 100).toFixed(0)}%`
                      }
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: any) => formatCurrency(value)}
                      contentStyle={{
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="mt-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    💡 <strong>Diversification Tip:</strong> Avoid putting more than 50% of your
                    portfolio in a single stock to manage risk.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="card text-center py-12">
            <p className="text-xl text-gray-600 dark:text-gray-400 mb-4">
              You don't have any holdings yet.
            </p>
            <Link href="/market">
              <button className="btn-primary">Start Trading</button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
