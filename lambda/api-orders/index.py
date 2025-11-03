"""
API Lambda: Get Orders
Returns recent orders from DynamoDB

Endpoint: GET /orders?limit=50&status=notified
Query Parameters:
- limit: Number of orders to return (default: 50)
- status: Filter by status (optional)

Interview Notes:
- Uses DynamoDB Scan for simplicity (acceptable for dashboard use case)
- In high-volume production, would use GSI with pagination
- Handles Decimal serialization (DynamoDB uses Decimal, JSON needs float)
- Sorts by timestamp descending for most recent first
"""

import json
import os
import boto3
from decimal import Decimal
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table(os.environ['DYNAMODB_TABLE_NAME'])


def decimal_default(obj):
    """Convert Decimal to float for JSON serialization"""
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError


def handler(event, context):
    """
    GET /orders
    Query parameters:
    - limit: Number of orders to return (default: 50)
    - status: Filter by status (optional)
    """
    try:
        # Parse query parameters
        query_params = event.get('queryStringParameters') or {}
        limit = int(query_params.get('limit', 50))
        status_filter = query_params.get('status')

        print(f"Fetching orders - limit: {limit}, status: {status_filter}")

        # Query or scan table
        if status_filter:
            # Use StatusIndex GSI for efficient status filtering
            response = table.query(
                IndexName='StatusIndex',
                KeyConditionExpression=Key('status').eq(status_filter),
                Limit=limit,
                ScanIndexForward=False  # Most recent first
            )
            orders = response.get('Items', [])
        else:
            # Get all orders from all statuses using StatusIndex and merge
            # This is more efficient than a full table scan for getting recent orders
            all_statuses = ['pending', 'payment_complete', 'shipped', 'notified']
            orders = []
            
            # Query each status with a larger limit to ensure we get enough recent orders
            # We'll sort and trim later
            per_status_limit = limit  # Get limit from each status, then sort and trim
            
            for status in all_statuses:
                response = table.query(
                    IndexName='StatusIndex',
                    KeyConditionExpression=Key('status').eq(status),
                    Limit=per_status_limit,  # Get up to limit from each status
                    ScanIndexForward=False  # Most recent first (by timestamp in GSI)
                )
                orders.extend(response.get('Items', []))
            
            # Sort all orders by timestamp descending (most recent first)
            orders.sort(key=lambda x: x.get('timestamp', 0), reverse=True)
            
            # Limit to requested number (this is the FINAL limit)
            orders = orders[:limit]

        print(f"Found {len(orders)} orders")

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET,OPTIONS',
            },
            'body': json.dumps({
                'orders': orders,
                'count': len(orders)
            }, default=decimal_default)
        }

    except Exception as e:
        print(f"Error fetching orders: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            'body': json.dumps({
                'error': str(e)
            })
        }

