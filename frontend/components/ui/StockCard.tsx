import { Company } from '@/types';
import { formatCurrency, formatPercent } from '@/lib/utils';
import Link from 'next/link';

interface StockCardProps {
  company: Company;
}

export default function StockCard({ company }: StockCardProps) {
  const isPositive = company.change_percent >= 0;

  return (
    <Link href={`/market/${company.id}`}>
      <div className="card hover:shadow-lg transition-shadow cursor-pointer">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h3 className="font-bold text-lg">{company.symbol}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">{company.name}</p>
          </div>
          <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-700">
            {company.sector}
          </span>
        </div>

        <div className="mt-4">
          <p className="text-2xl font-bold">{formatCurrency(company.current_price)}</p>
          <p
            className={`text-sm font-semibold ${
              isPositive ? 'text-ethiopian-green' : 'text-ethiopian-red'
            }`}
          >
            {formatPercent(company.change_percent)}
          </p>
        </div>

        {company.pe_ratio && (
          <div className="mt-3 text-xs text-gray-600 dark:text-gray-400">
            P/E Ratio: {company.pe_ratio.toFixed(2)}
          </div>
        )}
      </div>
    </Link>
  );
}
