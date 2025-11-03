/**
 * TypeScript Type Definitions for Order Fulfillment Dashboard
 * 
 * These types match the data structure from the backend API
 */

export interface OrderItem {
  productId: string;
  productName: string;
  category: string;
  price: number;
  quantity: number;
  itemTotal: number;
}

export interface ShippingAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface ShippingInfo {
  shippingMethod: string;
  shippingCarrier: string;
  shippingCost: number;
  trackingNumber: string;
  estimatedDelivery: number;
  shippedAt: number;
}

export interface Order {
  orderId: string;
  timestamp: number;
  customerEmail: string;
  customerName: string;
  shippingAddress: ShippingAddress;
  items: OrderItem[];
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  status: 'pending' | 'payment_complete' | 'shipped' | 'notified';
  source: string;
  generatedAt: string;
  paymentProcessedAt?: number;
  shippedAt?: number;
  notifiedAt?: number;
  shippingInfo?: ShippingInfo;
}

export interface LambdaMetrics {
  invocations: number;
  errors: number;
  success_rate: number;
}

export interface SystemMetrics {
  totalOrders: number;
  statusCounts: {
    pending: number;
    payment_complete: number;
    shipped: number;
    notified: number;
  };
  ordersPerMinute: number;
  lambdaMetrics: {
    [key: string]: LambdaMetrics;
  };
  timestamp: string;
}

export interface OrderSubmission {
  customerEmail: string;
  customerName: string;
  items: OrderItem[];
  totalAmount: number;
  shippingAddress?: ShippingAddress;
  paymentMethod?: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}

// ==========================================
// Analytics Types
// ==========================================

export interface TimeSeriesData {
  timestamp: number;
  date: string;
  count: number;
  revenue?: number;
}

export interface StatusBreakdown {
  status: string;
  count: number;
  percentage: number;
  color: string;
}

export interface ProcessingTimeData {
  stage: string;
  averageTime: number; // in milliseconds
  color: string;
}

export interface ProductStats {
  productId: string;
  productName: string;
  quantity: number;
  revenue: number;
  orders: number;
}

export interface CarrierDistribution {
  carrier: string;
  count: number;
  percentage: number;
  color: string;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  averageOrderValue: number;
  revenueGrowth: number;
  orderCount: number;
  ordersToday: number;
}

export type TimePeriod = 'hour' | 'day' | 'week';

