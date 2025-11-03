/**
 * Activity Feed Component
 * 
 * Live feed showing recent order activities
 * Updates every 2 seconds, shows last 20 activities
 */

import { useEffect, useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ordersApi } from '../services/api';
import { detectActivities, formatRelativeTime } from '../lib/activityUtils';
import type { Activity } from '../lib/activityUtils';
import { ActivityItem } from './ActivityItem';
import { Activity as ActivityIcon, ChevronDown, ChevronUp } from 'lucide-react';

export const ActivityFeed: React.FC = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [relativeTimestamps, setRelativeTimestamps] = useState<Map<string, string>>(new Map());
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch recent orders for activity detection
  const { data: orders = [] } = useQuery({
    queryKey: ['activity-orders', 50],
    queryFn: () => ordersApi.getOrders(50), // Get 50 recent orders
    refetchInterval: 2000, // Refresh every 2 seconds for real-time feel
  });

  // Detect activities from orders
  const activities = detectActivities(orders);

  // Update relative timestamps every second
  useEffect(() => {
    const updateTimestamps = () => {
      const newTimestamps = new Map<string, string>();
      activities.forEach(activity => {
        newTimestamps.set(activity.id, formatRelativeTime(activity.timestamp));
      });
      setRelativeTimestamps(newTimestamps);
    };

    updateTimestamps();
    const interval = setInterval(updateTimestamps, 1000);

    return () => clearInterval(interval);
  }, [activities]);

  // Auto-scroll to top when new activities arrive
  useEffect(() => {
    if (scrollRef.current && !isCollapsed) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activities.length, isCollapsed]);

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50 cursor-pointer"
        onClick={() => setIsCollapsed(!isCollapsed)}
      >
        <div className="flex items-center">
          <div className="relative">
            <ActivityIcon className="w-5 h-5 text-blue-600" />
            {activities.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </div>
          <h3 className="ml-2 text-sm font-semibold text-gray-900">Live Activity</h3>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-xs text-gray-500">
            {activities.length} recent
          </span>
          {isCollapsed ? (
            <ChevronDown className="w-4 h-4 text-gray-500" />
          ) : (
            <ChevronUp className="w-4 h-4 text-gray-500" />
          )}
        </div>
      </div>

      {/* Activity List */}
      {!isCollapsed && (
        <div
          ref={scrollRef}
          className="overflow-y-auto max-h-96 p-3 space-y-2"
          style={{ scrollBehavior: 'smooth' }}
        >
          {activities.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ActivityIcon className="w-12 h-12 text-gray-300 mb-2" />
              <p className="text-sm text-gray-500">No recent activity</p>
              <p className="text-xs text-gray-400 mt-1">
                Activities will appear as orders are processed
              </p>
            </div>
          ) : (
            <>
              {activities.map((activity) => (
                <ActivityItem
                  key={activity.id}
                  activity={activity}
                  relativeTime={relativeTimestamps.get(activity.id) || 'Just now'}
                />
              ))}
            </>
          )}
        </div>
      )}

      {/* Footer */}
      {!isCollapsed && activities.length > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-t border-gray-200">
          <p className="text-xs text-gray-500 text-center">
            Showing last {activities.length} activities • Updates every 2s
          </p>
        </div>
      )}
    </div>
  );
};

