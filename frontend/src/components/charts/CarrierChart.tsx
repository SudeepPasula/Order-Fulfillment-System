/**
 * Carrier Distribution Chart
 * 
 * Pie/Donut chart showing shipping carrier usage
 * Shows UPS, FedEx, USPS, DHL breakdown
 */

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { CarrierDistribution } from '../../types/order';
import { Package } from 'lucide-react';

interface CarrierChartProps {
  data: CarrierDistribution[];
}

export const CarrierChart: React.FC<CarrierChartProps> = ({ data }) => {
  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Shipping Carrier Distribution</h3>
        <div className="h-80 flex flex-col items-center justify-center text-gray-500">
          <Package className="w-12 h-12 mb-2 text-gray-400" />
          <p>No shipping data available yet</p>
          <p className="text-xs mt-1">Carriers will appear as orders are shipped</p>
        </div>
      </div>
    );
  }

  // Custom label to show percentages
  const renderCustomLabel = (entry: any) => {
    return `${entry.percentage.toFixed(1)}%`;
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Shipping Carrier Distribution</h3>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={renderCustomLabel}
            outerRadius={100}
            innerRadius={60}
            fill="#8884d8"
            dataKey="count"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number, name: string, props: any) => [
              `${value.toLocaleString()} shipments (${props.payload.percentage.toFixed(1)}%)`,
              props.payload.carrier
            ]}
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              padding: '0.75rem'
            }}
          />
          <Legend
            verticalAlign="bottom"
            height={36}
            formatter={(value, entry: any) => {
              const item = data.find(d => d.carrier === value);
              return `${value} (${item?.count || 0})`;
            }}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Carrier Details */}
      <div className="mt-4 space-y-2">
        {data.map((carrier) => (
          <div key={carrier.carrier} className="flex items-center justify-between py-2 border-b last:border-b-0">
            <div className="flex items-center">
              <div
                className="w-4 h-4 rounded mr-2"
                style={{ backgroundColor: carrier.color }}
              />
              <span className="text-sm font-medium text-gray-700">{carrier.carrier}</span>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">{carrier.count.toLocaleString()} shipments</span>
              <span className="text-sm font-semibold text-gray-900">{carrier.percentage.toFixed(1)}%</span>
            </div>
          </div>
        ))}
      </div>

      {/* Insights */}
      {data.length > 0 && (
        <div className="mt-4 p-3 bg-purple-50 rounded-lg">
          <p className="text-sm text-purple-800">
            <span className="font-semibold">📦 Most Used:</span>{' '}
            {data[0].carrier} handles {data[0].percentage.toFixed(1)}% of shipments
          </p>
        </div>
      )}
    </div>
  );
};

