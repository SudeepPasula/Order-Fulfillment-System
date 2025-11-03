/**
 * Processing Time Bar Chart
 * 
 * Shows average processing time for each stage
 * Horizontal bar chart with color coding
 */

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { ProcessingTimeData } from '../../types/order';
import { formatDuration } from '../../lib/analyticsUtils';

interface ProcessingTimeChartProps {
  data: ProcessingTimeData[];
}

export const ProcessingTimeChart: React.FC<ProcessingTimeChartProps> = ({ data }) => {
  if (data.length === 0 || data.every(d => d.averageTime === 0)) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Average Processing Time by Stage</h3>
        <div className="h-80 flex items-center justify-center text-gray-500">
          No completed orders yet
        </div>
      </div>
    );
  }

  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
          <p className="font-semibold text-gray-900">{payload[0].payload.stage}</p>
          <p className="text-sm text-gray-600">
            Average: <span className="font-medium">{formatDuration(payload[0].value)}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  // Calculate total time
  const totalTime = data.reduce((sum, d) => sum + d.averageTime, 0);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-2">Average Processing Time by Stage</h3>
      <p className="text-sm text-gray-600 mb-6">
        Total average processing time: <span className="font-semibold">{formatDuration(totalTime)}</span>
      </p>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={250}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            type="number"
            stroke="#6b7280"
            style={{ fontSize: '12px' }}
            tickFormatter={(value) => formatDuration(value)}
          />
          <YAxis
            dataKey="stage"
            type="category"
            stroke="#6b7280"
            style={{ fontSize: '12px' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="averageTime" radius={[0, 8, 8, 0]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Stage Details */}
      <div className="mt-6 grid grid-cols-3 gap-4">
        {data.map((stage) => (
          <div key={stage.stage} className="text-center">
            <div
              className="w-3 h-3 rounded-full mx-auto mb-2"
              style={{ backgroundColor: stage.color }}
            />
            <p className="text-xs text-gray-600">{stage.stage}</p>
            <p className="text-sm font-semibold text-gray-900">
              {formatDuration(stage.averageTime)}
            </p>
            <p className="text-xs text-gray-500">
              {((stage.averageTime / totalTime) * 100).toFixed(0)}% of total
            </p>
          </div>
        ))}
      </div>

      {/* Performance Indicator */}
      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
        <p className="text-sm text-blue-800">
          <span className="font-semibold">💡 Insight:</span>{' '}
          {data[0].averageTime > data[1].averageTime && data[0].averageTime > data[2].averageTime
            ? `${data[0].stage} stage takes the longest. Consider optimization.`
            : data[1].averageTime > data[2].averageTime
            ? `${data[1].stage} stage is the bottleneck.`
            : `Processing is well-balanced across all stages.`}
        </p>
      </div>
    </div>
  );
};

