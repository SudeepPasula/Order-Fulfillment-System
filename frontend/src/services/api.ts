/**
 * API Service Layer
 * 
 * Handles all HTTP communication with the backend API Gateway
 * Uses axios for HTTP requests with proper error handling
 */

import axios, { AxiosError } from 'axios';
import { Order, SystemMetrics, OrderSubmission } from '../types/order';

// Get API URL from environment variable
// In production, this would be set during build
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Create axios instance with default configuration
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 second timeout
});

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    console.error('API Error:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
      console.error('Response status:', error.response.status);
    }
    return Promise.reject(error);
  }
);

/**
 * API methods for interacting with the backend
 */
export const ordersApi = {
  /**
   * Fetch recent orders from DynamoDB
   * @param limit - Number of orders to return (default: 50)
   * @param status - Optional filter by status
   */
  getOrders: async (limit = 50, status?: string): Promise<Order[]> => {
    try {
      const params: Record<string, any> = { limit };
      if (status) {
        params.status = status;
      }

      const response = await api.get('/orders', { params });
      return response.data.orders || [];
    } catch (error) {
      console.error('Error fetching orders:', error);
      throw error;
    }
  },

  /**
   * Fetch system metrics (order counts, Lambda stats, etc.)
   */
  getMetrics: async (): Promise<SystemMetrics> => {
    try {
      const response = await api.get('/metrics');
      return response.data;
    } catch (error) {
      console.error('Error fetching metrics:', error);
      throw error;
    }
  },

  /**
   * Submit a manual order to the SQS queue
   * @param order - Order details to submit
   */
  submitOrder: async (order: OrderSubmission): Promise<{ orderId: string; message: string }> => {
    try {
      const response = await api.post('/orders', order);
      return response.data;
    } catch (error) {
      console.error('Error submitting order:', error);
      throw error;
    }
  },
};

export default api;

