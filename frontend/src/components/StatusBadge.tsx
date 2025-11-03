/**
 * StatusBadge Component
 * 
 * Displays a colored badge showing the order status
 * with appropriate icon and styling
 */

import { CheckCircle2, Clock, Package, Bell } from 'lucide-react';

interface StatusBadgeProps {
  status: 'pending' | 'payment_complete' | 'shipped' | 'notified';
}

const statusConfig = {
  pending: {
    icon: Clock,
    label: 'Pending',
    className: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  },
  payment_complete: {
    icon: CheckCircle2,
    label: 'Payment Complete',
    className: 'bg-blue-100 text-blue-800 border-blue-300',
  },
  shipped: {
    icon: Package,
    label: 'Shipped',
    className: 'bg-purple-100 text-purple-800 border-purple-300',
  },
  notified: {
    icon: Bell,
    label: 'Complete',
    className: 'bg-green-100 text-green-800 border-green-300',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${config.className}`}
    >
      <Icon className="w-3 h-3 mr-1" />
      {config.label}
    </span>
  );
};

