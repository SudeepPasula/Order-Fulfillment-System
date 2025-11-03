/**
 * ManualOrderForm Component
 * 
 * Form to submit manual orders through the API
 * Features:
 * - Customer info input
 * - Dynamic item list (add/remove items)
 * - Total calculation
 * - Form validation
 */

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { OrderSubmission, OrderItem } from '../types/order';

interface ManualOrderFormProps {
  onSubmit: (order: OrderSubmission) => void;
  isSubmitting: boolean;
}

export const ManualOrderForm: React.FC<ManualOrderFormProps> = ({ onSubmit, isSubmitting }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [items, setItems] = useState<OrderItem[]>([
    {
      productId: 'MANUAL-001',
      productName: '',
      category: 'Manual',
      price: 0,
      quantity: 1,
      itemTotal: 0,
    },
  ]);

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        productId: `MANUAL-${String(items.length + 1).padStart(3, '0')}`,
        productName: '',
        category: 'Manual',
        price: 0,
        quantity: 1,
        itemTotal: 0,
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleItemChange = (index: number, field: keyof OrderItem, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };

    // Recalculate item total when price or quantity changes
    if (field === 'price' || field === 'quantity') {
      newItems[index].itemTotal = newItems[index].price * newItems[index].quantity;
    }

    setItems(newItems);
  };

  const calculateTotal = () => {
    return items.reduce((sum, item) => sum + item.itemTotal, 0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const order: OrderSubmission = {
      customerName,
      customerEmail,
      items,
      totalAmount: calculateTotal(),
    };

    onSubmit(order);

    // Reset form
    setCustomerName('');
    setCustomerEmail('');
    setItems([
      {
        productId: 'MANUAL-001',
        productName: '',
        category: 'Manual',
        price: 0,
        quantity: 1,
        itemTotal: 0,
      },
    ]);
    setIsOpen(false);
  };

  const handleCancel = () => {
    setIsOpen(false);
    // Reset form on cancel
    setCustomerName('');
    setCustomerEmail('');
    setItems([
      {
        productId: 'MANUAL-001',
        productName: '',
        category: 'Manual',
        price: 0,
        quantity: 1,
        itemTotal: 0,
      },
    ]);
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
      >
        <Plus className="w-5 h-5 mr-2" />
        Manual Order
      </button>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-2xl mx-auto my-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Submit Manual Order</h3>
          <p className="text-sm text-gray-500 mt-1">Order will be sent to SQS for processing</p>
        </div>
        <button
          onClick={handleCancel}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Customer Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Customer Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="John Doe"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Customer Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="john@example.com"
            />
          </div>
        </div>

        {/* Items */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Order Items <span className="text-red-500">*</span>
          </label>
          <div className="space-y-2">
            {items.map((item, index) => (
              <div key={index} className="flex gap-2 items-start">
                <input
                  type="text"
                  value={item.productName}
                  onChange={(e) => handleItemChange(index, 'productName', e.target.value)}
                  required
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Product name"
                />
                <input
                  type="number"
                  value={item.price || ''}
                  onChange={(e) => handleItemChange(index, 'price', parseFloat(e.target.value) || 0)}
                  required
                  min="0"
                  step="0.01"
                  className="w-24 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Price"
                />
                <input
                  type="number"
                  value={item.quantity}
                  onChange={(e) => handleItemChange(index, 'quantity', parseInt(e.target.value) || 1)}
                  required
                  min="1"
                  className="w-20 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Qty"
                />
                <div className="w-24 px-3 py-2 bg-gray-50 border border-gray-300 rounded-md text-sm text-gray-700">
                  ${item.itemTotal.toFixed(2)}
                </div>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(index)}
                    className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-md transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={handleAddItem}
            className="mt-2 text-sm text-blue-600 hover:text-blue-800 inline-flex items-center font-medium transition-colors"
          >
            <Plus className="w-4 h-4 mr-1" /> Add Item
          </button>
        </div>

        {/* Total */}
        <div className="border-t pt-4">
          <div className="flex justify-between items-center text-lg font-semibold">
            <span className="text-gray-700">Total:</span>
            <span className="text-gray-900">${calculateTotal().toFixed(2)}</span>
          </div>
        </div>

        {/* Submit */}
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? 'Submitting...' : 'Submit Order'}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSubmitting}
            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

