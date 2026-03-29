'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import StockCard from '@/components/ui/StockCard';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { getCompanies, getCurrentUser } from '@/lib/api';
import { Company, User } from '@/types';
import { wsClient } from '@/lib/websocket';

export default function MarketPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSector, setSelectedSector] = useState<string>('All');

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
      const [userData, companiesData] = await Promise.all([
        getCurrentUser(),
        getCompanies(),
      ]);

      setUser(userData);
      setCompanies(companiesData);
    } catch (error) {
      console.error('Error loading data:', error);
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

  const sectors = ['All', ...new Set(companies.map((c) => c.sector))];
  const filteredCompanies =
    selectedSector === 'All'
      ? companies
      : companies.filter((c) => c.sector === selectedSector);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Navbar user={user || undefined} />

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Market</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Explore all {companies.length} Ethiopian companies available for trading.
          </p>
        </div>

        {/* Sector Filter */}
        <div className="mb-6">
          <div className="flex flex-wrap gap-2">
            {sectors.map((sector) => (
              <button
                key={sector}
                onClick={() => setSelectedSector(sector)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  selectedSector === sector
                    ? 'bg-ethiopian-green text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                {sector}
              </button>
            ))}
          </div>
        </div>

        {/* Companies Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredCompanies.map((company) => (
            <StockCard key={company.id} company={company} />
          ))}
        </div>

        {filteredCompanies.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-600 dark:text-gray-400">
              No companies found in this sector.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
