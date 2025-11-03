/**
 * Activity Item Component
 * 
 * Single activity item in the feed
 * Shows icon, message, and relative timestamp
 */

import { Activity } from '../lib/activityUtils';
import { ShoppingCart, CreditCard, Package, CheckCircle, User } from 'lucide-react';

interface ActivityItemProps {
  activity: Activity;
  relativeTime: string;
}

// Activity configuration with icons and colors
const activityConfig = {
  new_order: {
    icon: ShoppingCart,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
  },
  payment: {
    icon: CreditCard,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
  },
  shipped: {
    icon: Package,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200',
  },
  completed: {
    icon: CheckCircle,
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
  },
  manual: {
    icon: User,
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200',
  },
};

export const ActivityItem: React.FC<ActivityItemProps> = ({ activity, relativeTime }) => {
  const config = activityConfig[activity.type];
  const Icon = config.icon;

  return (
    <div
      className={`
        flex items-start p-3 rounded-lg border transition-all duration-200 hover:shadow-md
        ${config.bgColor} ${config.borderColor}
      `}
    >
      {/* Icon */}
      <div className={`flex-shrink-0 ${config.color}`}>
        <Icon className="w-5 h-5" />
      </div>

      {/* Content */}
      <div className="ml-3 flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">
          {activity.message}
        </p>
        <div className="flex items-center justify-between mt-1">
          <p className="text-xs text-gray-500 truncate" title={activity.orderId}>
            #{activity.orderId.substring(0, 8)}...
          </p>
          <p className="text-xs text-gray-400 ml-2 flex-shrink-0">
            {relativeTime}
          </p>
        </div>
        {activity.amount && (
          <p className="text-xs font-semibold text-gray-700 mt-1">
            ${activity.amount.toFixed(2)}
          </p>
        )}
      </div>
    </div>
  );
};

