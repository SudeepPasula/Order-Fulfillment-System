/**
 * OrderDetailsModal Component
 * 
 * Modal displaying complete order details:
 * - Customer information
 * - Order items
 * - Payment details
 * - Shipping information
 * - Processing timeline
 */

import { X, Package, CreditCard, Truck, MapPin } from 'lucide-react';
import { Order } from '../types/order';
import { StatusBadge } from './StatusBadge';

interface OrderDetailsModalProps {
  order: Order | null;
  onClose: () => void;
}

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({ order, onClose }) => {
  if (!order) return null;

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white flex items-center justify-between p-6 border-b z-10">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Order Details</h2>
            <p className="text-sm text-gray-500 font-mono mt-1">{order.orderId}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Status */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">Status</h3>
            <StatusBadge status={order.status} />
          </div>

          {/* Customer Info */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2 flex items-center">
              <Package className="w-4 h-4 mr-2" />
              Customer Information
            </h3>
            <div className="bg-gray-50 rounded-lg p-4 space-y-2">
              <div>
                <span className="text-sm font-medium text-gray-700">Name:</span>
                <span className="text-sm text-gray-900 ml-2">{order.customerName}</span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-700">Email:</span>
                <span className="text-sm text-gray-900 ml-2">{order.customerEmail}</span>
              </div>
              {order.shippingAddress && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <p className="text-sm font-medium text-gray-700 flex items-center mb-2">
                    <MapPin className="w-4 h-4 mr-1" /> Shipping Address
                  </p>
                  <div className="text-sm text-gray-900 space-y-1">
                    <p>{order.shippingAddress.street}</p>
                    <p>
                      {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                      {order.shippingAddress.zipCode}
                    </p>
                    <p>{order.shippingAddress.country}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Order Items */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">Order Items</h3>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="space-y-3">
                {order.items.map((item, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center py-2 border-b border-gray-200 last:border-b-0"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">{item.productName}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-gray-500 bg-gray-200 px-2 py-1 rounded">
                          {item.category}
                        </span>
                        <span className="text-xs text-gray-500">
                          ${item.price.toFixed(2)} × {item.quantity}
                        </span>
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-gray-900 ml-4">
                      ${item.itemTotal.toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center pt-3 mt-3 border-t border-gray-300">
                <span className="text-base font-bold text-gray-900">Total:</span>
                <span className="text-lg font-bold text-gray-900">
                  ${order.totalAmount.toFixed(2)} {order.currency}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Info */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2 flex items-center">
              <CreditCard className="w-4 h-4 mr-2" />
              Payment Information
            </h3>
            <div className="bg-gray-50 rounded-lg p-4 space-y-2">
              <div>
                <span className="text-sm font-medium text-gray-700">Method:</span>
                <span className="text-sm text-gray-900 ml-2 capitalize">
                  {order.paymentMethod.replace('_', ' ')}
                </span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-700">Currency:</span>
                <span className="text-sm text-gray-900 ml-2">{order.currency}</span>
              </div>
              {order.paymentProcessedAt && (
                <div>
                  <span className="text-sm font-medium text-gray-700">Processed:</span>
                  <span className="text-sm text-gray-900 ml-2">
                    {formatDate(order.paymentProcessedAt)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Shipping Info */}
          {order.shippingInfo && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2 flex items-center">
                <Truck className="w-4 h-4 mr-2" />
                Shipping Information
              </h3>
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div>
                  <span className="text-sm font-medium text-gray-700">Carrier:</span>
                  <span className="text-sm text-gray-900 ml-2">{order.shippingInfo.shippingCarrier}</span>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-700">Method:</span>
                  <span className="text-sm text-gray-900 ml-2">{order.shippingInfo.shippingMethod}</span>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-700">Tracking:</span>
                  <span className="text-sm text-gray-900 ml-2 font-mono">
                    {order.shippingInfo.trackingNumber}
                  </span>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-700">Cost:</span>
                  <span className="text-sm text-gray-900 ml-2">
                    ${order.shippingInfo.shippingCost.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-sm font-medium text-gray-700">Estimated Delivery:</span>
                  <span className="text-sm text-gray-900 ml-2">
                    {formatDate(order.shippingInfo.estimatedDelivery)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Timeline */}
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">Processing Timeline</h3>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="space-y-3">
                <div className="flex items-start">
                  <div className="flex-shrink-0 w-2 h-2 mt-1.5 bg-blue-500 rounded-full"></div>
                  <div className="ml-3 flex-1">
                    <p className="text-sm font-medium text-gray-900">Order Created</p>
                    <p className="text-xs text-gray-500">{formatDate(order.timestamp)}</p>
                    <p className="text-xs text-gray-400 mt-1">Source: {order.source}</p>
                  </div>
                </div>

                {order.paymentProcessedAt && (
                  <div className="flex items-start">
                    <div className="flex-shrink-0 w-2 h-2 mt-1.5 bg-green-500 rounded-full"></div>
                    <div className="ml-3 flex-1">
                      <p className="text-sm font-medium text-gray-900">Payment Processed</p>
                      <p className="text-xs text-gray-500">{formatDate(order.paymentProcessedAt)}</p>
                    </div>
                  </div>
                )}

                {order.shippedAt && (
                  <div className="flex items-start">
                    <div className="flex-shrink-0 w-2 h-2 mt-1.5 bg-purple-500 rounded-full"></div>
                    <div className="ml-3 flex-1">
                      <p className="text-sm font-medium text-gray-900">Shipped</p>
                      <p className="text-xs text-gray-500">{formatDate(order.shippedAt)}</p>
                    </div>
                  </div>
                )}

                {order.notifiedAt && (
                  <div className="flex items-start">
                    <div className="flex-shrink-0 w-2 h-2 mt-1.5 bg-pink-500 rounded-full"></div>
                    <div className="ml-3 flex-1">
                      <p className="text-sm font-medium text-gray-900">Notification Sent</p>
                      <p className="text-xs text-gray-500">{formatDate(order.notifiedAt)}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

