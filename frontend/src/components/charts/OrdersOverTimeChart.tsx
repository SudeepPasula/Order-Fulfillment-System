/**
 * Orders Over Time Chart
 * 
 * Line chart showing order volume over time
 * Toggle between hourly, daily, and weekly views
 */

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import { TimeSeriesData, TimePeriod } from '../../types/order';

interface OrdersOverTimeChartProps {
  data: TimeSeriesData[];
  activePeriod: TimePeriod;
  onPeriodChange: (period: TimePeriod) => void;
}

export const OrdersOverTimeChart: React.FC<OrdersOverTimeChartProps> = ({ 
  data,
  activePeriod,
  onPeriodChange 
}) => {
  const handlePeriodChange = (period: TimePeriod) => {
    onPeriodChange(period);
  };

  const periods: { id: TimePeriod; label: string }[] = [
    { id: 'hour', label: 'Hourly' },
    { id: 'day', label: 'Daily' },
    { id: 'week', label: 'Weekly' }
  ];

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Orders Over Time</h3>
        <div className="h-80 flex items-center justify-center text-gray-500">
          No data available
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      {/* Header with Period Toggle */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900">Orders Over Time</h3>
        
        {/* Period Toggle Buttons */}
        <div className="inline-flex rounded-md shadow-sm" role="group">
          {periods.map((period) => (
            <button
              key={period.id}
              type="button"
              onClick={() => handlePeriodChange(period.id)}
              className={`
                px-4 py-2 text-sm font-medium
                first:rounded-l-lg last:rounded-r-lg
                border border-gray-300
                transition-colors duration-200
                ${
                  activePeriod === period.id
                    ? 'bg-blue-600 text-white border-blue-600 z-10'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }
              `}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={300}>
        <LineChart
          data={data}
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            dataKey="date"
            stroke="#6b7280"
            style={{ fontSize: '12px' }}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis
            stroke="#6b7280"
            style={{ fontSize: '12px' }}
            label={{ value: 'Orders', angle: -90, position: 'insideLeft', style: { fontSize: '12px' } }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              padding: '0.75rem'
            }}
            formatter={(value: number) => [value, 'Orders']}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="count"
            stroke="#2563eb"
            strokeWidth={2}
            dot={{ fill: '#2563eb', r: 4 }}
            activeDot={{ r: 6 }}
            name="Orders"
          />
        </LineChart>
      </ResponsiveContainer>

      {/* Summary Stats */}
      <div className="mt-4 grid grid-cols-3 gap-4 text-center">
        <div>
          <p className="text-sm text-gray-600">Total</p>
          <p className="text-xl font-bold text-gray-900">
            {data.reduce((sum, d) => sum + d.count, 0).toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-sm text-gray-600">Average</p>
          <p className="text-xl font-bold text-gray-900">
            {Math.round(data.reduce((sum, d) => sum + d.count, 0) / data.length).toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-sm text-gray-600">Peak</p>
          <p className="text-xl font-bold text-gray-900">
            {Math.max(...data.map(d => d.count)).toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
};

