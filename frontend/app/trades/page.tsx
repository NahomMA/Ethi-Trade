'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { getCurrentUser, getTrades, getCompanies } from '@/lib/api';
import { User, Trade, Company } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { format } from 'date-fns';

export default function TradesPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'buy' | 'sell'>('all');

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
      const [userData, tradesData, companiesData] = await Promise.all([
        getCurrentUser(),
        getTrades(100),
        getCompanies(),
      ]);

      setUser(userData);
      setTrades(tradesData);
      setCompanies(companiesData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  const getCompanyName = (companyId: number) => {
    const company = companies.find((c) => c.id === companyId);
    return company ? `${company.symbol} - ${company.name}` : 'Unknown';
  };

  const filteredTrades = trades.filter((trade) => {
    if (filter === 'all') return true;
    return trade.trade_type === filter;
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar user={user || undefined} />

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Trade History</h1>
          <p className="text-gray-600 dark:text-gray-400">
            View all your past transactions and trading activity.
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="mb-6">
          <div className="flex space-x-2">
            {(['all', 'buy', 'sell'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg font-medium capitalize ${
                  filter === f
                    ? 'bg-ethiopian-green text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Trades Table */}
        <div className="card">
          {filteredTrades.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-3 px-2">Date & Time</th>
                    <th className="text-left py-3 px-2">Company</th>
                    <th className="text-center py-3 px-2">Type</th>
                    <th className="text-right py-3 px-2">Quantity</th>
                    <th className="text-right py-3 px-2">Price</th>
                    <th className="text-right py-3 px-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTrades.map((trade) => (
                    <tr
                      key={trade.id}
                      className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <td className="py-4 px-2">
                        <div className="text-sm">
                          <div className="font-medium">
                            {format(new Date(trade.created_at), 'MMM dd, yyyy')}
                          </div>
                          <div className="text-gray-600 dark:text-gray-400">
                            {format(new Date(trade.created_at), 'HH:mm:ss')}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-2">
                        <p className="font-medium">{getCompanyName(trade.company_id)}</p>
                      </td>
                      <td className="py-4 px-2 text-center">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold ${
                            trade.trade_type === 'buy'
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                          }`}
                        >
                          {trade.trade_type.toUpperCase()}
                        </span>
                      </td>
                      <td className="text-right py-4 px-2">{trade.quantity}</td>
                      <td className="text-right py-4 px-2">{formatCurrency(trade.price)}</td>
                      <td className="text-right py-4 px-2 font-semibold">
                        {formatCurrency(trade.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-xl text-gray-600 dark:text-gray-400">
                No {filter !== 'all' ? filter : ''} trades found.
              </p>
            </div>
          )}
        </div>

        {/* Summary Stats */}
        {trades.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
            <div className="card">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Trades</p>
              <p className="text-2xl font-bold">{trades.length}</p>
            </div>

            <div className="card">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Buy Orders</p>
              <p className="text-2xl font-bold text-ethiopian-green">
                {trades.filter((t) => t.trade_type === 'buy').length}
              </p>
            </div>

            <div className="card">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Sell Orders</p>
              <p className="text-2xl font-bold text-ethiopian-red">
                {trades.filter((t) => t.trade_type === 'sell').length}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
