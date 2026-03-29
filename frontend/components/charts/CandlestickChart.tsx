'use client';

import { PriceHistory } from '@/types';
import { format } from 'date-fns';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

interface CandlestickChartProps {
  data: PriceHistory[];
}

export default function CandlestickChart({ data }: CandlestickChartProps) {
  const chartData = data.map((item) => ({
    timestamp: format(new Date(item.timestamp), 'MMM dd HH:mm'),
    price: item.close_price,
    high: item.high_price,
    low: item.low_price,
  }));

  return (
    <ResponsiveContainer width="100%" height={400}>
      <ComposedChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis
          dataKey="timestamp"
          angle={-45}
          textAnchor="end"
          height={80}
          tick={{ fontSize: 12 }}
        />
        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12 }} />
        <Tooltip
          contentStyle={{
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            border: 'none',
            borderRadius: '8px',
            color: '#fff',
          }}
        />
        <Legend />
        <Line
          type="monotone"
          dataKey="price"
          stroke="#078930"
          strokeWidth={2}
          dot={false}
          name="Price"
        />
        <Line
          type="monotone"
          dataKey="high"
          stroke="#FCDD09"
          strokeWidth={1}
          dot={false}
          name="High"
          strokeDasharray="5 5"
        />
        <Line
          type="monotone"
          dataKey="low"
          stroke="#DA121A"
          strokeWidth={1}
          dot={false}
          name="Low"
          strokeDasharray="5 5"
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
