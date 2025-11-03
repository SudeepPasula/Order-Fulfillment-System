/**
 * Activity Feed Utilities
 * 
 * Functions to detect and process order activities for the live feed
 */

import { Order } from '../types/order';

export interface Activity {
  id: string;
  type: 'new_order' | 'payment' | 'shipped' | 'completed' | 'manual';
  orderId: string;
  customerName: string;
  timestamp: number;
  message: string;
  amount?: number;
  carrier?: string;
}

/**
 * Detect activities from orders
 * Returns activities sorted by most recent first
 */
export const detectActivities = (orders: Order[]): Activity[] => {
  const activities: Activity[] = [];
  const now = Math.floor(Date.now() / 1000);
  const fiveMinutesAgo = now - 300; // 5 minutes

  // Filter to recent orders (last 5 minutes)
  const recentOrders = orders.filter(order => {
    // Check if any timestamp is within last 5 minutes
    return (
      order.timestamp > fiveMinutesAgo ||
      (order.paymentProcessedAt && order.paymentProcessedAt > fiveMinutesAgo) ||
      (order.shippedAt && order.shippedAt > fiveMinutesAgo) ||
      (order.notifiedAt && order.notifiedAt > fiveMinutesAgo)
    );
  });

  recentOrders.forEach(order => {
    // Completed (notified)
    if (order.notifiedAt && order.notifiedAt > fiveMinutesAgo) {
      activities.push({
        id: `${order.orderId}-completed`,
        type: 'completed',
        orderId: order.orderId,
        customerName: order.customerName,
        timestamp: order.notifiedAt,
        message: `Order completed for ${order.customerName}`,
        amount: order.totalAmount
      });
    }

    // Shipped
    if (order.shippedAt && order.shippedAt > fiveMinutesAgo) {
      activities.push({
        id: `${order.orderId}-shipped`,
        type: 'shipped',
        orderId: order.orderId,
        customerName: order.customerName,
        timestamp: order.shippedAt,
        message: `Shipped via ${order.shippingInfo?.shippingCarrier || 'carrier'}`,
        carrier: order.shippingInfo?.shippingCarrier
      });
    }

    // Payment processed
    if (order.paymentProcessedAt && order.paymentProcessedAt > fiveMinutesAgo) {
      activities.push({
        id: `${order.orderId}-payment`,
        type: 'payment',
        orderId: order.orderId,
        customerName: order.customerName,
        timestamp: order.paymentProcessedAt,
        message: `Payment processed: $${order.totalAmount.toFixed(2)}`,
        amount: order.totalAmount
      });
    }

    // New order
    if (order.timestamp > fiveMinutesAgo && order.status === 'pending') {
      const isManual = order.source === 'dashboard' || order.paymentMethod === 'manual_submission';
      activities.push({
        id: `${order.orderId}-new`,
        type: isManual ? 'manual' : 'new_order',
        orderId: order.orderId,
        customerName: order.customerName,
        timestamp: order.timestamp,
        message: isManual 
          ? `Manual order from ${order.customerName}`
          : `New order from ${order.customerName}`,
        amount: order.totalAmount
      });
    }
  });

  // Sort by timestamp descending (most recent first)
  // Remove duplicates (keep most recent activity per order)
  const seen = new Set<string>();
  const uniqueActivities = activities
    .sort((a, b) => b.timestamp - a.timestamp)
    .filter(activity => {
      const key = `${activity.orderId}-${activity.type}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  // Return top 20 activities
  return uniqueActivities.slice(0, 20);
};

/**
 * Format relative time (e.g., "2 seconds ago", "1 minute ago")
 */
export const formatRelativeTime = (timestamp: number): string => {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - timestamp;

  if (diff < 5) return 'Just now';
  if (diff < 60) return `${diff} seconds ago`;
  if (diff < 120) return '1 minute ago';
  if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
  if (diff < 7200) return '1 hour ago';
  if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
  
  return new Date(timestamp * 1000).toLocaleTimeString();
};

