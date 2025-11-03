/**
 * OrderPipeline Component
 * 
 * Visual representation of the order processing pipeline
 * Shows each stage with current counts
 */

import { Server, Inbox, CreditCard, Truck, Bell, Database } from 'lucide-react';
import { SystemMetrics } from '../types/order';

interface OrderPipelineProps {
  metrics: SystemMetrics | undefined;
}

export const OrderPipeline: React.FC<OrderPipelineProps> = ({ metrics }) => {
  const stages = [
    {
      icon: Server,
      label: 'ECS Generator',
      count: '✓',
      color: 'bg-blue-100 text-blue-600',
      description: 'Generates orders',
    },
    {
      icon: Inbox,
      label: 'SQS Queue',
      count: metrics?.statusCounts.pending || 0,
      color: 'bg-purple-100 text-purple-600',
      description: 'Message queue',
    },
    {
      icon: CreditCard,
      label: 'Payment',
      count: metrics?.statusCounts.payment_complete || 0,
      color: 'bg-green-100 text-green-600',
      description: 'Process payment',
    },
    {
      icon: Truck,
      label: 'Shipping',
      count: metrics?.statusCounts.shipped || 0,
      color: 'bg-orange-100 text-orange-600',
      description: 'Assign shipping',
    },
    {
      icon: Bell,
      label: 'Notify',
      count: '✓',
      color: 'bg-pink-100 text-pink-600',
      description: 'Send notification',
    },
    {
      icon: Database,
      label: 'DynamoDB',
      count: metrics?.totalOrders || 0,
      color: 'bg-indigo-100 text-indigo-600',
      description: 'Store completed',
    },
  ];

  return (
    <div className="bg-white rounded-lg shadow p-6 mb-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Processing Pipeline</h3>
      <div className="flex items-center justify-center flex-wrap gap-3 sm:gap-0 sm:flex-nowrap">
        {stages.map((stage, index) => (
          <div key={stage.label} className="flex items-center">
            <div className="flex flex-col items-center group px-2">
              <div
                className={`${stage.color} rounded-lg p-3.5 mb-2 hover:scale-105 transition-all cursor-help shadow-sm hover:shadow-md relative`}
                title={`${stage.label}: ${stage.description}`}
              >
                <stage.icon className="w-6 h-6" />
                {/* Tooltip on hover */}
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10">
                  {stage.description}
                  <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                    <div className="border-4 border-transparent border-t-gray-900"></div>
                  </div>
                </div>
              </div>
              <p className="text-xs font-medium text-gray-700 text-center whitespace-nowrap">{stage.label}</p>
              <p className="text-sm font-bold text-gray-900">{stage.count}</p>
            </div>
            {index < stages.length - 1 && (
              <div className="hidden sm:block flex-shrink-0 w-6 lg:w-10 h-1 bg-gradient-to-r from-gray-300 to-gray-400 mx-1.5"></div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

