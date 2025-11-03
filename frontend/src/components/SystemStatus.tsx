import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ordersApi } from '../services/api';
import {
  Activity,
  CheckCircle2,
  AlertCircle,
  Clock,
  Database,
  Inbox,
  Bell,
  Server,
  CreditCard,
  HardDrive,
  Truck,
  Mail,
} from 'lucide-react';

interface ServiceStatus {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  icon: React.ElementType;
  description: string;
  metrics?: {
    label: string;
    value: string | number;
  }[];
}

export const SystemStatus: React.FC = () => {
  // Fetch metrics to determine service health
  const { data: metrics, isLoading } = useQuery({
    queryKey: ['metrics'],
    queryFn: ordersApi.getMetrics,
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Fetch recent orders to check pipeline health
  const { data: orders = [] } = useQuery({
    queryKey: ['orders', 10],
    queryFn: () => ordersApi.getOrders(10),
    refetchInterval: 10000,
  });

  // Determine service statuses based on metrics and data
  const getServiceStatuses = (): ServiceStatus[] => {
    if (!metrics) return [];

    const paymentProcessor = metrics.lambdaMetrics['OrderFulfillment-PaymentProcessor'];
    const shippingProcessor = metrics.lambdaMetrics['OrderFulfillment-ShippingProcessor'];
    const notificationProcessor = metrics.lambdaMetrics['OrderFulfillment-NotificationProcessor'];

    // Check if orders are flowing (recent orders exist)
    const recentOrdersExist = orders.length > 0;
    const hasRecentOrder =
      orders.length > 0 && Date.now() - orders[0].timestamp * 1000 < 60000; // Within last minute

    return [
      {
        name: 'ECS Order Generator',
        status: hasRecentOrder ? 'healthy' : recentOrdersExist ? 'degraded' : 'down',
        icon: Server,
        description: 'Containerized order generation service',
        metrics: [
          {
            label: 'Last Order',
            value: orders.length > 0 ? `${Math.floor((Date.now() - orders[0].timestamp * 1000) / 1000)}s ago` : 'N/A',
          },
          {
            label: 'Order Rate',
            value: `${metrics.ordersPerMinute.toFixed(1)}/min`,
          },
        ],
      },
      {
        name: 'SQS Order Queue',
        status: metrics.statusCounts.pending < 100 ? 'healthy' : 'degraded',
        icon: Inbox,
        description: 'Message queue for order ingestion',
        metrics: [
          {
            label: 'Messages',
            value: metrics.statusCounts.pending,
          },
          {
            label: 'Status',
            value: metrics.statusCounts.pending === 0 ? 'Empty' : 'Processing',
          },
        ],
      },
      {
        name: 'Payment Processor',
        status:
          paymentProcessor.success_rate >= 95
            ? 'healthy'
            : paymentProcessor.success_rate >= 80
            ? 'degraded'
            : 'down',
        icon: CreditCard,
        description: 'Lambda function for payment validation',
        metrics: [
          {
            label: 'Success Rate',
            value: `${paymentProcessor.success_rate.toFixed(1)}%`,
          },
          {
            label: 'Invocations',
            value: paymentProcessor.invocations,
          },
          {
            label: 'Errors',
            value: paymentProcessor.errors,
          },
        ],
      },
      {
        name: 'Shipping Processor',
        status:
          shippingProcessor.success_rate >= 95
            ? 'healthy'
            : shippingProcessor.success_rate >= 80
            ? 'degraded'
            : 'down',
        icon: Truck,
        description: 'Lambda function for shipping assignment',
        metrics: [
          {
            label: 'Success Rate',
            value: `${shippingProcessor.success_rate.toFixed(1)}%`,
          },
          {
            label: 'Invocations',
            value: shippingProcessor.invocations,
          },
          {
            label: 'Errors',
            value: shippingProcessor.errors,
          },
        ],
      },
      {
        name: 'SNS Notification Topic',
        status: 'healthy', // Assume healthy if notification processor is working
        icon: Bell,
        description: 'Pub/sub messaging for notifications',
        metrics: [
          {
            label: 'Subscribers',
            value: '1 (Notification Lambda)',
          },
          {
            label: 'Status',
            value: 'Active',
          },
        ],
      },
      {
        name: 'Notification Processor',
        status:
          notificationProcessor.success_rate >= 95
            ? 'healthy'
            : notificationProcessor.success_rate >= 80
            ? 'degraded'
            : 'down',
        icon: Mail,
        description: 'Lambda function for customer notifications',
        metrics: [
          {
            label: 'Success Rate',
            value: `${notificationProcessor.success_rate.toFixed(1)}%`,
          },
          {
            label: 'Invocations',
            value: notificationProcessor.invocations,
          },
          {
            label: 'Errors',
            value: notificationProcessor.errors,
          },
        ],
      },
      {
        name: 'DynamoDB Orders Table',
        status: metrics.totalOrders > 0 ? 'healthy' : 'down',
        icon: Database,
        description: 'NoSQL database for order storage',
        metrics: [
          {
            label: 'Total Orders',
            value: metrics.totalOrders.toLocaleString(),
          },
          {
            label: 'Completed',
            value: metrics.statusCounts.notified.toLocaleString(),
          },
        ],
      },
      {
        name: 'ElastiCache Redis',
        status: 'healthy', // Assume healthy (graceful degradation if down)
        icon: HardDrive,
        description: 'In-memory cache for order data',
        metrics: [
          {
            label: 'Cache',
            value: 'Active',
          },
          {
            label: 'TTL',
            value: '1 hour',
          },
        ],
      },
    ];
  };

  const services = getServiceStatuses();

  // Calculate overall system health
  const getOverallStatus = (): { status: 'healthy' | 'degraded' | 'down'; message: string } => {
    if (services.length === 0) return { status: 'down', message: 'Unable to determine status' };

    const healthyCount = services.filter((s) => s.status === 'healthy').length;
    const degradedCount = services.filter((s) => s.status === 'degraded').length;
    const downCount = services.filter((s) => s.status === 'down').length;

    if (downCount > 0) {
      return {
        status: 'down',
        message: `${downCount} service${downCount > 1 ? 's' : ''} down`,
      };
    }

    if (degradedCount > 0) {
      return {
        status: 'degraded',
        message: `${degradedCount} service${degradedCount > 1 ? 's' : ''} degraded`,
      };
    }

    return {
      status: 'healthy',
      message: 'All systems operational',
    };
  };

  const overallStatus = getOverallStatus();

  const getStatusColor = (status: 'healthy' | 'degraded' | 'down') => {
    switch (status) {
      case 'healthy':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'degraded':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'down':
        return 'text-red-600 bg-red-50 border-red-200';
    }
  };

  const getStatusIcon = (status: 'healthy' | 'degraded' | 'down') => {
    switch (status) {
      case 'healthy':
        return <CheckCircle2 className="w-5 h-5" />;
      case 'degraded':
        return <AlertCircle className="w-5 h-5" />;
      case 'down':
        return <AlertCircle className="w-5 h-5" />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <Activity className="w-16 h-16 text-gray-400 mx-auto mb-4 animate-pulse" />
          <p className="text-gray-500">Loading system status...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Overall Status Banner */}
        <div
          className={`rounded-lg border-2 p-6 mb-8 ${getStatusColor(overallStatus.status)}`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {getStatusIcon(overallStatus.status)}
              <div>
                <h2 className="text-2xl font-bold">System Status</h2>
                <p className="text-sm mt-1">{overallStatus.message}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Clock className="w-4 h-4" />
              <span>
                Last updated: {new Date().toLocaleTimeString()}
              </span>
            </div>
          </div>
        </div>

        {/* Service Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {services.map((service) => {
            const Icon = service.icon;
            return (
              <div
                key={service.name}
                className="bg-white rounded-lg shadow-md border-2 border-gray-200 overflow-hidden hover:shadow-lg transition-shadow"
              >
                <div className="p-6">
                  {/* Service Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="bg-blue-100 rounded-lg p-3">
                        <Icon className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {service.name}
                        </h3>
                        <p className="text-sm text-gray-500">{service.description}</p>
                      </div>
                    </div>
                    <div
                      className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(
                        service.status
                      )}`}
                    >
                      {getStatusIcon(service.status)}
                      <span className="capitalize">{service.status}</span>
                    </div>
                  </div>

                  {/* Service Metrics */}
                  {service.metrics && service.metrics.length > 0 && (
                    <div className="border-t pt-4">
                      <div className="grid grid-cols-3 gap-4">
                        {service.metrics.map((metric, index) => (
                          <div key={index}>
                            <p className="text-xs text-gray-500 mb-1">{metric.label}</p>
                            <p className="text-sm font-semibold text-gray-900">
                              {metric.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* System Architecture Diagram */}
        <div className="bg-white rounded-lg shadow-md p-6 mt-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">System Architecture</h3>
          <div className="flex items-center justify-between flex-wrap gap-4">
            {services.map((service, index) => {
              const Icon = service.icon;
              return (
                <React.Fragment key={service.name}>
                  <div className="flex flex-col items-center">
                    <div
                      className={`rounded-lg p-4 ${
                        service.status === 'healthy'
                          ? 'bg-green-50 border-2 border-green-300'
                          : service.status === 'degraded'
                          ? 'bg-yellow-50 border-2 border-yellow-300'
                          : 'bg-red-50 border-2 border-red-300'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <p className="text-xs text-gray-600 mt-2 text-center max-w-[80px]">
                      {service.name.split(' ')[0]}
                    </p>
                  </div>
                  {index < services.length - 1 && (
                    <div className="flex-1 h-0.5 bg-gray-300 min-w-[20px]"></div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="bg-white rounded-lg shadow-md p-6 mt-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Status Legend</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
              <div>
                <p className="font-medium text-gray-900">Healthy</p>
                <p className="text-sm text-gray-500">Service operating normally</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-yellow-600" />
              <div>
                <p className="font-medium text-gray-900">Degraded</p>
                <p className="text-sm text-gray-500">Reduced performance or errors</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <div>
                <p className="font-medium text-gray-900">Down</p>
                <p className="text-sm text-gray-500">Service unavailable</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

