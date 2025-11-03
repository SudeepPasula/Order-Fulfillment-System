/**
 * Dashboard Component
 * 
 * Main dashboard view that orchestrates all components:
 * - Fetches and displays orders (polling every 3 seconds)
 * - Fetches and displays metrics (polling every 5 seconds)
 * - Handles manual order submission
 * - Manages order details modal
 */

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ordersApi } from '../services/api';
import { Order, OrderSubmission } from '../types/order';
import { SystemMetrics as SystemMetricsComponent } from './SystemMetrics';
import { OrderPipeline } from './OrderPipeline';
import { OrdersList } from './OrdersList';
import { ManualOrderForm } from './ManualOrderForm';
import { OrderDetailsModal } from './OrderDetailsModal';
import { ActivityFeed } from './ActivityFeed';
import { RefreshCw } from 'lucide-react';

export const Dashboard: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [orderLimit, setOrderLimit] = useState(50); // Start with 50, can load more

  // Fetch orders - polling every 3 seconds for real-time updates
  const { data: orders = [], isLoading: ordersLoading, refetch: refetchOrders } = useQuery({
    queryKey: ['orders', orderLimit],
    queryFn: () => ordersApi.getOrders(orderLimit),
    refetchInterval: 3000, // Poll every 3 seconds
    staleTime: 2000, // Consider data stale after 2 seconds
  });

  // Fetch metrics - polling every 5 seconds
  const { data: metrics, isLoading: metricsLoading, refetch: refetchMetrics } = useQuery({
    queryKey: ['metrics'],
    queryFn: ordersApi.getMetrics,
    refetchInterval: 5000, // Poll every 5 seconds
    staleTime: 4000, // Consider data stale after 4 seconds
  });

  // Submit manual order mutation
  const submitOrderMutation = useMutation({
    mutationFn: (order: OrderSubmission) => ordersApi.submitOrder(order),
    onSuccess: (data) => {
      // Refetch orders and metrics after successful submission
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['metrics'] });
      
      alert(`✅ Order submitted successfully!\n\nOrder ID: ${data.orderId}\n\nThe order will be processed through the pipeline and appear in the list shortly.`);
    },
    onError: (error: any) => {
      const errorMessage = error.response?.data?.error || error.message || 'Unknown error occurred';
      alert(`❌ Failed to submit order:\n\n${errorMessage}\n\nPlease try again.`);
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      // Force refetch both queries immediately
      await Promise.all([
        refetchOrders(),
        refetchMetrics()
      ]);
    } finally {
      // Stop spinning after 500ms minimum (for visual feedback)
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const handleLoadMore = () => {
    setOrderLimit(prev => prev + 50); // Load 50 more at a time
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white">
                🏪 Order Fulfillment Dashboard
              </h1>
              <p className="text-blue-100 text-sm mt-1">
                Real-time monitoring of your microservices order pipeline
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center px-4 py-2 border border-blue-400 rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </button>
              <ManualOrderForm
                onSubmit={(order) => submitOrderMutation.mutate(order)}
                isSubmitting={submitOrderMutation.isPending}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* System Metrics Cards */}
        <SystemMetricsComponent metrics={metrics} isLoading={metricsLoading} />

        {/* Pipeline Visualization */}
        <OrderPipeline metrics={metrics} />

        {/* Orders List and Activity Feed Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Orders List - Takes 2/3 on large screens */}
          <div className="lg:col-span-2">
            <OrdersList
              orders={orders}
              isLoading={ordersLoading}
              onOrderClick={setSelectedOrder}
            />

            {/* Load More Button */}
            {metrics && orders.length < metrics.totalOrders && (
              <div className="mt-4 text-center">
                <button
                  onClick={handleLoadMore}
                  className="inline-flex items-center px-6 py-3 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                >
                  Load More Orders (showing {orders.length} of {metrics.totalOrders})
                </button>
              </div>
            )}
          </div>

          {/* Activity Feed - Takes 1/3 on large screens */}
          <div className="lg:col-span-1">
            <div className="sticky top-4">
              <ActivityFeed />
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>
            Dashboard updates every 3 seconds • {orders.length} orders displayed • 
            {metrics && ` ${metrics.totalOrders.toLocaleString()} total in system`}
          </p>
          <p className="mt-1">
            Built with React + TypeScript + Tailwind CSS • API: AWS API Gateway + Lambda
          </p>
        </div>
      </div>

      {/* Order Details Modal */}
      <OrderDetailsModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
    </div>
  );
};

