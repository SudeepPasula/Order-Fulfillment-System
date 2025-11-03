/**
 * Analytics Data Processing Utilities
 * 
 * Functions to process order data for analytics charts and visualizations
 */

import { 
  Order, 
  TimeSeriesData, 
  StatusBreakdown, 
  ProcessingTimeData, 
  ProductStats, 
  CarrierDistribution,
  AnalyticsSummary,
  TimePeriod
} from '../types/order';

// Status colors matching StatusBadge component
const STATUS_COLORS = {
  pending: '#eab308',      // yellow
  payment_complete: '#3b82f6', // blue
  shipped: '#8b5cf6',      // purple
  notified: '#10b981'      // green
};

const CARRIER_COLORS = {
  UPS: '#351c15',          // brown
  FedEx: '#4d148c',        // purple
  USPS: '#0066cc',         // blue
  DHL: '#ffcc00',          // yellow
  Other: '#9ca3af'         // gray
};

/**
 * Group orders by time period (hour/day/week)
 * Fills in all time slots with zeros for complete time series
 */
export const groupOrdersByPeriod = (
  orders: Order[], 
  period: TimePeriod
): TimeSeriesData[] => {
  const now = new Date();
  const timeSlots = new Map<string, { count: number; revenue: number; timestamp: number; date: Date }>();

  // Determine time range and create all time slots
  let slots: Date[] = [];
  
  switch (period) {
    case 'hour':
      // Last 24 hours
      for (let i = 23; i >= 0; i--) {
        const date = new Date(now);
        date.setHours(date.getHours() - i, 0, 0, 0);
        slots.push(date);
      }
      break;
    case 'day':
      // Last 30 days
      for (let i = 29; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);
        slots.push(date);
      }
      break;
    case 'week':
      // Last 8 weeks (starting from Monday)
      for (let i = 7; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - (i * 7));
        // Set to Monday of that week
        const dayOfWeek = date.getDay();
        const diff = date.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
        date.setDate(diff);
        date.setHours(0, 0, 0, 0);
        slots.push(date);
      }
      break;
  }

  // Initialize all time slots with zero
  slots.forEach(date => {
    const key = getTimeSlotKey(date, period);
    timeSlots.set(key, {
      count: 0,
      revenue: 0,
      timestamp: Math.floor(date.getTime() / 1000),
      date: new Date(date)
    });
  });

  // Fill in actual order data
  orders.forEach(order => {
    const date = new Date(order.timestamp * 1000);
    const key = getTimeSlotKey(date, period);
    
    const existing = timeSlots.get(key);
    if (existing) {
      existing.count += 1;
      existing.revenue += order.totalAmount;
    }
  });

  // Convert to array and sort by timestamp
  return Array.from(timeSlots.values())
    .map(data => ({
      date: formatDateLabel(data.date, period),
      timestamp: data.timestamp,
      count: data.count,
      revenue: data.revenue
    }))
    .sort((a, b) => a.timestamp - b.timestamp);
};

/**
 * Get time slot key for grouping
 */
const getTimeSlotKey = (date: Date, period: TimePeriod): string => {
  const d = new Date(date);
  
  switch (period) {
    case 'hour':
      d.setMinutes(0, 0, 0);
      return d.toISOString();
    case 'day':
      d.setHours(0, 0, 0, 0);
      return d.toISOString().split('T')[0];
    case 'week':
      // Set to Monday of that week
      const dayOfWeek = d.getDay();
      const diff = d.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
      d.setDate(diff);
      d.setHours(0, 0, 0, 0);
      return d.toISOString().split('T')[0];
  }
};

/**
 * Format date label based on period
 */
const formatDateLabel = (date: Date, period: TimePeriod): string => {
  switch (period) {
    case 'hour':
      return date.toLocaleTimeString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        hour: 'numeric',
        hour12: true
      });
    case 'day':
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      });
    case 'week':
      const endDate = new Date(date);
      endDate.setDate(endDate.getDate() + 6);
      return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  }
};

/**
 * Calculate status breakdown with percentages
 */
export const getStatusBreakdown = (orders: Order[]): StatusBreakdown[] => {
  if (orders.length === 0) return [];

  const statusCounts = new Map<string, number>();
  
  orders.forEach(order => {
    const count = statusCounts.get(order.status) || 0;
    statusCounts.set(order.status, count + 1);
  });

  const total = orders.length;

  return Array.from(statusCounts.entries())
    .map(([status, count]) => ({
      status: formatStatusLabel(status),
      count,
      percentage: (count / total) * 100,
      color: STATUS_COLORS[status as keyof typeof STATUS_COLORS] || '#6b7280'
    }))
    .sort((a, b) => b.count - a.count);
};

/**
 * Format status label for display
 */
const formatStatusLabel = (status: string): string => {
  const labels: { [key: string]: string } = {
    pending: 'Pending',
    payment_complete: 'Payment Complete',
    shipped: 'Shipped',
    notified: 'Complete'
  };
  return labels[status] || status;
};

/**
 * Calculate average processing times for each stage
 */
export const calculateProcessingTimes = (orders: Order[]): ProcessingTimeData[] => {
  const completedOrders = orders.filter(o => o.paymentProcessedAt && o.shippedAt && o.notifiedAt);
  
  if (completedOrders.length === 0) {
    return [
      { stage: 'Payment', averageTime: 0, color: '#10b981' },
      { stage: 'Shipping', averageTime: 0, color: '#8b5cf6' },
      { stage: 'Notification', averageTime: 0, color: '#3b82f6' }
    ];
  }

  const paymentTimes: number[] = [];
  const shippingTimes: number[] = [];
  const notificationTimes: number[] = [];

  completedOrders.forEach(order => {
    if (order.paymentProcessedAt) {
      paymentTimes.push((order.paymentProcessedAt - order.timestamp) * 1000); // to ms
    }
    if (order.shippedAt && order.paymentProcessedAt) {
      shippingTimes.push((order.shippedAt - order.paymentProcessedAt) * 1000);
    }
    if (order.notifiedAt && order.shippedAt) {
      notificationTimes.push((order.notifiedAt - order.shippedAt) * 1000);
    }
  });

  const average = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  return [
    { stage: 'Payment', averageTime: average(paymentTimes), color: '#10b981' },
    { stage: 'Shipping', averageTime: average(shippingTimes), color: '#8b5cf6' },
    { stage: 'Notification', averageTime: average(notificationTimes), color: '#3b82f6' }
  ];
};

/**
 * Get top products by quantity and revenue
 */
export const getTopProducts = (orders: Order[], limit = 10): ProductStats[] => {
  const productMap = new Map<string, ProductStats>();

  orders.forEach(order => {
    order.items.forEach(item => {
      const existing = productMap.get(item.productId);
      if (existing) {
        existing.quantity += item.quantity;
        existing.revenue += item.itemTotal;
        existing.orders += 1;
      } else {
        productMap.set(item.productId, {
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          revenue: item.itemTotal,
          orders: 1
        });
      }
    });
  });

  return Array.from(productMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, limit);
};

/**
 * Get carrier distribution
 */
export const getCarrierDistribution = (orders: Order[]): CarrierDistribution[] => {
  const ordersWithShipping = orders.filter(o => o.shippingInfo?.shippingCarrier);
  
  if (ordersWithShipping.length === 0) return [];

  const carrierCounts = new Map<string, number>();

  ordersWithShipping.forEach(order => {
    const carrier = order.shippingInfo!.shippingCarrier;
    carrierCounts.set(carrier, (carrierCounts.get(carrier) || 0) + 1);
  });

  const total = ordersWithShipping.length;

  return Array.from(carrierCounts.entries())
    .map(([carrier, count]) => ({
      carrier,
      count,
      percentage: (count / total) * 100,
      color: CARRIER_COLORS[carrier as keyof typeof CARRIER_COLORS] || CARRIER_COLORS.Other
    }))
    .sort((a, b) => b.count - a.count);
};

/**
 * Calculate analytics summary
 */
export const getAnalyticsSummary = (orders: Order[]): AnalyticsSummary => {
  if (orders.length === 0) {
    return {
      totalRevenue: 0,
      averageOrderValue: 0,
      revenueGrowth: 0,
      orderCount: 0,
      ordersToday: 0
    };
  }

  const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
  const averageOrderValue = totalRevenue / orders.length;

  // Calculate orders today
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTimestamp = Math.floor(today.getTime() / 1000);
  const ordersToday = orders.filter(o => o.timestamp >= todayTimestamp).length;

  // Calculate revenue growth (compare last 24h to previous 24h)
  const now = Math.floor(Date.now() / 1000);
  const oneDayAgo = now - 86400;
  const twoDaysAgo = now - 172800;

  const recentRevenue = orders
    .filter(o => o.timestamp >= oneDayAgo)
    .reduce((sum, order) => sum + order.totalAmount, 0);

  const previousRevenue = orders
    .filter(o => o.timestamp >= twoDaysAgo && o.timestamp < oneDayAgo)
    .reduce((sum, order) => sum + order.totalAmount, 0);

  const revenueGrowth = previousRevenue > 0 
    ? ((recentRevenue - previousRevenue) / previousRevenue) * 100 
    : 0;

  return {
    totalRevenue,
    averageOrderValue,
    revenueGrowth,
    orderCount: orders.length,
    ordersToday
  };
};

/**
 * Format currency
 */
export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
};

/**
 * Format duration in ms to readable string
 */
export const formatDuration = (ms: number): string => {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  } else if (ms < 60000) {
    return `${(ms / 1000).toFixed(2)}s`;
  } else {
    return `${(ms / 60000).toFixed(2)}min`;
  }
};

