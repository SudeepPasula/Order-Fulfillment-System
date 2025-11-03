/**
 * SystemMetrics Component
 * 
 * Displays key system metrics in card format:
 * - Total orders
 * - Success rate
 * - Orders per minute
 * - Orders in processing
 */

import { TrendingUp, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { SystemMetrics as SystemMetricsType } from '../types/order';

interface SystemMetricsProps {
  metrics: SystemMetricsType | undefined;
  isLoading: boolean;
}

export const SystemMetrics: React.FC<SystemMetricsProps> = ({ metrics, isLoading }) => {
  if (isLoading || !metrics) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-lg shadow p-6 animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-8 bg-gray-200 rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }

  // Calculate success rate from payment processor
  const successRate =
    metrics.lambdaMetrics['OrderFulfillment-PaymentProcessor']?.success_rate || 100;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      {/* Total Orders */}
      <div className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Total Orders</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{metrics.totalOrders.toLocaleString()}</p>
          </div>
          <div className="bg-blue-100 rounded-full p-3">
            <TrendingUp className="w-6 h-6 text-blue-600" />
          </div>
        </div>
      </div>

      {/* Success Rate */}
      <div className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Success Rate</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{successRate.toFixed(1)}%</p>
          </div>
          <div className="bg-green-100 rounded-full p-3">
            <CheckCircle className="w-6 h-6 text-green-600" />
          </div>
        </div>
      </div>

      {/* Orders/Min */}
      <div className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Orders/Min</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">
              {metrics.ordersPerMinute.toFixed(1)}
            </p>
          </div>
          <div className="bg-purple-100 rounded-full p-3">
            <Clock className="w-6 h-6 text-purple-600" />
          </div>
        </div>
      </div>

      {/* Processing */}
      <div className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Processing</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">
              {metrics.statusCounts.payment_complete + metrics.statusCounts.shipped}
            </p>
          </div>
          <div className="bg-yellow-100 rounded-full p-3">
            <AlertCircle className="w-6 h-6 text-yellow-600" />
          </div>
        </div>
      </div>
    </div>
  );
};

