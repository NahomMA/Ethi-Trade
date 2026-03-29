'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import CandlestickChart from '@/components/charts/CandlestickChart';
import { getCompany, getCurrentUser, getPriceHistory, createTrade } from '@/lib/api';
import { Company, User, PriceHistory } from '@/types';
import { formatCurrency, formatPercent, formatCompactNumber } from '@/lib/utils';
import { wsClient } from '@/lib/websocket';

export default function CompanyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const companyId = parseInt(params.id as string);

  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [priceHistory, setPriceHistory] = useState<PriceHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'1D' | '1W' | '1M'>('1D');
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>('buy');
  const [quantity, setQuantity] = useState(1);
  const [trading, setTrading] = useState(false);
  const [tradeMessage, setTradeMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
  }, [router, companyId, period]);

  const loadData = async () => {
    try {
      const [userData, companyData, historyData] = await Promise.all([
        getCurrentUser(),
        getCompany(companyId),
        getPriceHistory(companyId, period),
      ]);

      setUser(userData);
      setCompany(companyData);
      setPriceHistory(historyData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const connectWebSocket = () => {
    wsClient.connect((prices) => {
      const priceUpdate = prices.find((p: any) => p.id === companyId);
      if (priceUpdate && company) {
        setCompany({
          ...company,
          current_price: priceUpdate.price,
          change_percent: priceUpdate.change,
        });
      }
    });
  };

  const handleTrade = async () => {
    if (!company || !user) return;

    setTrading(true);
    setTradeMessage(null);

    try {
      await createTrade(company.id, tradeType, quantity);
      setTradeMessage({
        type: 'success',
        text: `Successfully ${tradeType === 'buy' ? 'bought' : 'sold'} ${quantity} shares!`,
      });

      // Refresh user data
      const userData = await getCurrentUser();
      setUser(userData);
      setQuantity(1);
    } catch (error: any) {
      setTradeMessage({
        type: 'error',
        text: error.response?.data?.detail || 'Trade failed. Please try again.',
      });
    } finally {
      setTrading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!company) {
    return <div>Company not found</div>;
  }

  const totalCost = company.current_price * quantity;
  const isPositive = company.change_percent >= 0;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar user={user || undefined} />

      <div className="container mx-auto px-4 py-8">
        {/* Company Header */}
        <div className="mb-8">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-4xl font-bold mb-2">{company.name}</h1>
              <p className="text-xl text-gray-600 dark:text-gray-400 mb-4">
                {company.symbol} • {company.sector}
              </p>
              <div className="flex items-end space-x-4">
                <p className="text-5xl font-bold">{formatCurrency(company.current_price)}</p>
                <p
                  className={`text-2xl font-semibold mb-1 ${
                    isPositive ? 'text-ethiopian-green' : 'text-ethiopian-red'
                  }`}
                >
                  {formatPercent(company.change_percent)}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-sm text-gray-600 dark:text-gray-400">Market Cap</p>
              <p className="text-xl font-bold">{formatCompactNumber(company.market_cap)} Birr</p>
              {company.pe_ratio && (
                <>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">P/E Ratio</p>
                  <p className="text-xl font-bold">{company.pe_ratio.toFixed(2)}</p>
                </>
              )}
            </div>
          </div>

          {company.description && (
            <p className="mt-4 text-gray-700 dark:text-gray-300">{company.description}</p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Chart */}
          <div className="lg:col-span-2">
            <div className="card">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold">Price Chart</h2>
                <div className="flex space-x-2">
                  {(['1D', '1W', '1M'] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`px-4 py-2 rounded-lg font-medium ${
                        period === p
                          ? 'bg-ethiopian-green text-white'
                          : 'bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <CandlestickChart data={priceHistory} />
            </div>
          </div>

          {/* Trading Panel */}
          <div>
            <div className="card sticky top-4">
              <h2 className="text-2xl font-bold mb-6">Trade {company.symbol}</h2>

              {tradeMessage && (
                <div
                  className={`mb-4 p-3 rounded ${
                    tradeMessage.type === 'success'
                      ? 'bg-green-100 text-green-800 border border-green-400'
                      : 'bg-red-100 text-red-800 border border-red-400'
                  }`}
                >
                  {tradeMessage.text}
                </div>
              )}

              <div className="mb-6">
                <div className="flex space-x-2 mb-4">
                  <button
                    onClick={() => setTradeType('buy')}
                    className={`flex-1 py-3 rounded-lg font-semibold ${
                      tradeType === 'buy'
                        ? 'bg-ethiopian-green text-white'
                        : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  >
                    Buy
                  </button>
                  <button
                    onClick={() => setTradeType('sell')}
                    className={`flex-1 py-3 rounded-lg font-semibold ${
                      tradeType === 'sell'
                        ? 'bg-ethiopian-red text-white'
                        : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  >
                    Sell
                  </button>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  />
                </div>

                <div className="bg-gray-100 dark:bg-gray-700 p-4 rounded-lg mb-4">
                  <div className="flex justify-between mb-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Price per share</span>
                    <span className="font-semibold">{formatCurrency(company.current_price)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Total</span>
                    <span className="text-xl font-bold">{formatCurrency(totalCost)}</span>
                  </div>
                </div>

                <button
                  onClick={handleTrade}
                  disabled={trading}
                  className={`w-full py-3 rounded-lg font-semibold text-white ${
                    tradeType === 'buy'
                      ? 'bg-ethiopian-green hover:bg-green-700'
                      : 'bg-ethiopian-red hover:bg-red-700'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {trading
                    ? 'Processing...'
                    : `${tradeType === 'buy' ? 'Buy' : 'Sell'} ${quantity} ${
                        quantity === 1 ? 'Share' : 'Shares'
                      }`}
                </button>
              </div>

              <div className="text-sm text-gray-600 dark:text-gray-400 space-y-2">
                <p>💡 <strong>Tip:</strong> Diversify your portfolio for better risk management.</p>
                <p>⚠️ <strong>Warning:</strong> Selling within 1 minute incurs a 2,000 Birr penalty.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
