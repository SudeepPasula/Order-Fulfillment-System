/**
 * Analytics Dashboard Component
 * 
 * Displays comprehensive analytics including:
 * - Orders over time
 * - Revenue trends
 * - Status breakdown
 * - Processing times
 * - Top products
 * - Carrier distribution
 */

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ordersApi } from '../services/api';
import { TimePeriod } from '../types/order';
import {
  getAnalyticsSummary,
  groupOrdersByPeriod,
  getStatusBreakdown,
  calculateProcessingTimes,
  getTopProducts,
  getCarrierDistribution,
  formatCurrency
} from '../lib/analyticsUtils';
import { TrendingUp, DollarSign, ShoppingCart, Clock } from 'lucide-react';
import { OrdersOverTimeChart } from './charts/OrdersOverTimeChart';
import { StatusPieChart } from './charts/StatusPieChart';
import { ProcessingTimeChart } from './charts/ProcessingTimeChart';
import { TopProductsTable } from './charts/TopProductsTable';
import { CarrierChart } from './charts/CarrierChart';

export const Analytics: React.FC = () => {
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('hour'); // Default to hourly view

  // Fetch orders - get a large dataset for analytics (10,000 orders for historical trends)
  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['orders', 10000],
    queryFn: () => ordersApi.getOrders(10000),
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Fetch metrics to get the REAL total order count
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ['metrics'],
    queryFn: ordersApi.getMetrics,
    refetchInterval: 10000,
  });

  const isLoading = ordersLoading || metricsLoading;

  // Calculate all analytics data
  const analytics = useMemo(() => {
    if (orders.length === 0) return null;

    const summary = getAnalyticsSummary(orders);
    
    // Override orderCount with REAL total from metrics (not just loaded orders)
    if (metrics) {
      summary.orderCount = metrics.totalOrders;
    }

    return {
      summary,
      timeSeries: groupOrdersByPeriod(orders, timePeriod),
      statusBreakdown: getStatusBreakdown(orders),
      processingTimes: calculateProcessingTimes(orders),
      topProducts: getTopProducts(orders, 10),
      carrierDistribution: getCarrierDistribution(orders)
    };
  }, [orders, timePeriod, metrics]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!analytics || orders.length === 0) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <ShoppingCart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-700 mb-2">No Data Available</h3>
          <p className="text-gray-500">Analytics will appear once orders are processed.</p>
        </div>
      </div>
    );
  }

  const { summary } = analytics;

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">📊 Analytics Dashboard</h1>
          <p className="text-gray-600 mt-2">
            Analyzing {orders.length.toLocaleString()} recent orders from {metrics ? metrics.totalOrders.toLocaleString() : 'N/A'} total
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          {/* Total Revenue */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-gray-600">Total Revenue</p>
              <div className="bg-green-100 rounded-full p-2">
                <DollarSign className="w-5 h-5 text-green-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {formatCurrency(summary.totalRevenue)}
            </p>
            <div className="mt-2 flex items-center">
              <TrendingUp className={`w-4 h-4 mr-1 ${summary.revenueGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`} />
              <span className={`text-sm font-medium ${summary.revenueGrowth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {summary.revenueGrowth >= 0 ? '+' : ''}{summary.revenueGrowth.toFixed(1)}% vs yesterday
              </span>
            </div>
          </div>

          {/* Average Order Value */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-gray-600">Avg Order Value</p>
              <div className="bg-blue-100 rounded-full p-2">
                <ShoppingCart className="w-5 h-5 text-blue-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {formatCurrency(summary.averageOrderValue)}
            </p>
            <p className="text-sm text-gray-500 mt-2">
              Per order
            </p>
          </div>

          {/* Total Orders */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-gray-600">Total Orders</p>
              <div className="bg-purple-100 rounded-full p-2">
                <ShoppingCart className="w-5 h-5 text-purple-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {summary.orderCount.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500 mt-2">
              {metrics ? `All time • ${orders.length} analyzed` : 'All time'}
            </p>
          </div>

          {/* Orders Today */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-gray-600">Orders Today</p>
              <div className="bg-orange-100 rounded-full p-2">
                <Clock className="w-5 h-5 text-orange-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {summary.ordersToday.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500 mt-2">
              Last 24 hours
            </p>
          </div>
        </div>

        {/* Charts Section */}
        <div className="space-y-6">
          {/* Orders Over Time */}
          <OrdersOverTimeChart 
            data={analytics.timeSeries}
            activePeriod={timePeriod}
            onPeriodChange={setTimePeriod}
          />

          {/* Status and Carrier Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <StatusPieChart data={analytics.statusBreakdown} />
            <CarrierChart data={analytics.carrierDistribution} />
          </div>

          {/* Processing Times */}
          <ProcessingTimeChart data={analytics.processingTimes} />

          {/* Top Products */}
          <TopProductsTable data={analytics.topProducts} />
        </div>

        {/* Debug Info (temp) */}
        <div className="mt-6 bg-gray-800 rounded-lg shadow p-4 text-white text-xs font-mono">
          <p><strong>Debug Info:</strong></p>
          <p>Total orders in system: {metrics?.totalOrders || 'Loading...'}</p>
          <p>Orders loaded for analysis: {orders.length}</p>
          <p>Time series data points: {analytics.timeSeries.length}</p>
          <p>Status breakdown items: {analytics.statusBreakdown.length}</p>
          <p>Top products: {analytics.topProducts.length}</p>
          <p>Carriers: {analytics.carrierDistribution.length}</p>
          <p className="mt-2 text-yellow-300">
            Note: Revenue/avg calculated from {orders.length} recent orders
          </p>
        </div>
      </div>
    </div>
  );
};

