/**
 * Top Products Table
 * 
 * Sortable table showing most ordered products
 * Columns: Product Name, Quantity Sold, Revenue, Orders
 */

import { useState } from 'react';
import { ProductStats } from '../../types/order';
import { formatCurrency } from '../../lib/analyticsUtils';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

interface TopProductsTableProps {
  data: ProductStats[];
}

type SortField = 'productName' | 'quantity' | 'revenue' | 'orders';
type SortDirection = 'asc' | 'desc';

export const TopProductsTable: React.FC<TopProductsTableProps> = ({ data }) => {
  const [sortField, setSortField] = useState<SortField>('quantity');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Products</h3>
        <div className="h-80 flex items-center justify-center text-gray-500">
          No product data available
        </div>
      </div>
    );
  }

  // Handle sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      // Toggle direction if same field
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      // New field, default to descending
      setSortField(field);
      setSortDirection('desc');
    }
  };

  // Sort data
  const sortedData = [...data].sort((a, b) => {
    const aValue = a[sortField];
    const bValue = b[sortField];

    if (typeof aValue === 'string') {
      return sortDirection === 'asc'
        ? aValue.localeCompare(bValue as string)
        : (bValue as string).localeCompare(aValue);
    }

    return sortDirection === 'asc' ? aValue - (bValue as number) : (bValue as number) - aValue;
  });

  // Sort icon component
  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-4 h-4 text-gray-400" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-4 h-4 text-blue-600" />
    ) : (
      <ArrowDown className="w-4 h-4 text-blue-600" />
    );
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Top Products</h3>
        <span className="text-sm text-gray-500">Top {sortedData.length} products</span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={() => handleSort('productName')}
                  className="group inline-flex items-center text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                >
                  Product Name
                  <span className="ml-2">
                    <SortIcon field="productName" />
                  </span>
                </button>
              </th>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={() => handleSort('quantity')}
                  className="group inline-flex items-center text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                >
                  Quantity Sold
                  <span className="ml-2">
                    <SortIcon field="quantity" />
                  </span>
                </button>
              </th>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={() => handleSort('revenue')}
                  className="group inline-flex items-center text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                >
                  Revenue
                  <span className="ml-2">
                    <SortIcon field="revenue" />
                  </span>
                </button>
              </th>
              <th className="px-4 py-3 text-left">
                <button
                  onClick={() => handleSort('orders')}
                  className="group inline-flex items-center text-xs font-medium text-gray-500 uppercase tracking-wider hover:text-gray-700"
                >
                  Orders
                  <span className="ml-2">
                    <SortIcon field="orders" />
                  </span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {sortedData.map((product, index) => (
              <tr key={product.productId} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center">
                    <div
                      className={`
                        w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold mr-3
                        ${index === 0 ? 'bg-yellow-100 text-yellow-700' : ''}
                        ${index === 1 ? 'bg-gray-100 text-gray-700' : ''}
                        ${index === 2 ? 'bg-orange-100 text-orange-700' : ''}
                        ${index > 2 ? 'bg-blue-50 text-blue-600' : ''}
                      `}
                    >
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{product.productName}</p>
                      <p className="text-xs text-gray-500">{product.productId}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="text-sm font-semibold text-gray-900">
                    {product.quantity.toLocaleString()}
                  </span>
                  <span className="text-xs text-gray-500 ml-1">units</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="text-sm font-semibold text-green-600">
                    {formatCurrency(product.revenue)}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span className="text-sm text-gray-900">{product.orders.toLocaleString()}</span>
                  <span className="text-xs text-gray-500 ml-1">orders</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary Stats */}
      <div className="mt-6 grid grid-cols-3 gap-4 pt-4 border-t border-gray-200">
        <div className="text-center">
          <p className="text-xs text-gray-600">Total Quantity</p>
          <p className="text-lg font-bold text-gray-900">
            {sortedData.reduce((sum, p) => sum + p.quantity, 0).toLocaleString()}
          </p>
        </div>
        <div className="text-center">
          <p className="text-xs text-gray-600">Total Revenue</p>
          <p className="text-lg font-bold text-green-600">
            {formatCurrency(sortedData.reduce((sum, p) => sum + p.revenue, 0))}
          </p>
        </div>
        <div className="text-center">
          <p className="text-xs text-gray-600">Avg Price/Unit</p>
          <p className="text-lg font-bold text-gray-900">
            {formatCurrency(
              sortedData.reduce((sum, p) => sum + p.revenue, 0) /
                sortedData.reduce((sum, p) => sum + p.quantity, 0)
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

