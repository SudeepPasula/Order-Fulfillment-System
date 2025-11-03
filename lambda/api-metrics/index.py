"""
API Lambda: Get Metrics
Returns system metrics from DynamoDB and CloudWatch

Endpoint: GET /metrics

Returns:
- Total orders count
- Orders by status (pending, payment_complete, shipped, notified)
- Lambda invocation metrics (last 15 minutes)
- Orders per minute rate

Interview Notes:
- Combines data from DynamoDB and CloudWatch for comprehensive view
- Uses StatusIndex GSI for efficient status counting
- CloudWatch metrics provide Lambda health monitoring
- 15-minute window balances freshness vs API call cost
- Success rate calculation shows pipeline reliability
"""

import json
import os
import boto3
from datetime import datetime, timedelta
from decimal import Decimal

dynamodb = boto3.resource('dynamodb')
cloudwatch = boto3.client('cloudwatch')
table = dynamodb.Table(os.environ['DYNAMODB_TABLE_NAME'])


def decimal_default(obj):
    """Convert Decimal to float for JSON serialization"""
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError


def handler(event, context):
    """
    GET /metrics
    Returns:
    - Total orders
    - Orders by status
    - Lambda invocation metrics
    - Average processing time
    """
    try:
        print("Fetching system metrics...")

        # Get orders by status using StatusIndex GSI
        # This is more accurate than table.scan() for large tables
        statuses = ['pending', 'payment_complete', 'shipped', 'notified']
        status_counts = {}
        
        for status in statuses:
            try:
                # Query with pagination to get accurate count
                count = 0
                last_evaluated_key = None
                
                while True:
                    query_params = {
                        'IndexName': 'StatusIndex',
                        'KeyConditionExpression': '#status = :status',
                        'ExpressionAttributeNames': {'#status': 'status'},
                        'ExpressionAttributeValues': {':status': status},
                        'Select': 'COUNT'
                    }
                    
                    if last_evaluated_key:
                        query_params['ExclusiveStartKey'] = last_evaluated_key
                    
                    response = table.query(**query_params)
                    count += response.get('Count', 0)
                    
                    last_evaluated_key = response.get('LastEvaluatedKey')
                    if not last_evaluated_key:
                        break
                
                status_counts[status] = count
            except Exception as e:
                print(f"Error querying status {status}: {str(e)}")
                status_counts[status] = 0

        # Calculate total from status counts (more accurate than scan)
        total_orders = sum(status_counts.values())
        
        print(f"Total orders: {total_orders}")
        print(f"Status counts: {status_counts}")

        # Get Lambda metrics from CloudWatch (last 15 minutes)
        end_time = datetime.utcnow()
        start_time = end_time - timedelta(minutes=15)

        lambda_functions = [
            'OrderFulfillment-PaymentProcessor',
            'OrderFulfillment-ShippingProcessor',
            'OrderFulfillment-NotificationProcessor'
        ]

        lambda_metrics = {}
        for func_name in lambda_functions:
            try:
                # Get invocations
                invocations_response = cloudwatch.get_metric_statistics(
                    Namespace='AWS/Lambda',
                    MetricName='Invocations',
                    Dimensions=[{'Name': 'FunctionName', 'Value': func_name}],
                    StartTime=start_time,
                    EndTime=end_time,
                    Period=60,  # 1 minute periods
                    Statistics=['Sum']
                )
                
                invocations = sum([point['Sum'] for point in invocations_response['Datapoints']])
                
                # Get errors
                errors_response = cloudwatch.get_metric_statistics(
                    Namespace='AWS/Lambda',
                    MetricName='Errors',
                    Dimensions=[{'Name': 'FunctionName', 'Value': func_name}],
                    StartTime=start_time,
                    EndTime=end_time,
                    Period=60,
                    Statistics=['Sum']
                )
                
                errors = sum([point['Sum'] for point in errors_response['Datapoints']])
                
                # Calculate success rate
                success_rate = round((invocations - errors) / invocations * 100, 2) if invocations > 0 else 100
                
                lambda_metrics[func_name] = {
                    'invocations': int(invocations),
                    'errors': int(errors),
                    'success_rate': success_rate
                }
                
                print(f"{func_name}: {invocations} invocations, {errors} errors, {success_rate}% success")
                
            except Exception as e:
                print(f"Error getting CloudWatch metrics for {func_name}: {str(e)}")
                lambda_metrics[func_name] = {
                    'invocations': 0,
                    'errors': 0,
                    'success_rate': 100
                }

        # Calculate orders per minute (based on recent orders, not total)
        # Get orders from last 15 minutes to calculate accurate rate
        fifteen_minutes_ago = int((datetime.utcnow() - timedelta(minutes=15)).timestamp())
        
        recent_orders = 0
        try:
            # Query notified orders (completed) from last 15 minutes
            response = table.query(
                IndexName='StatusIndex',
                KeyConditionExpression='#status = :status',
                FilterExpression='#timestamp >= :fifteen_min_ago',
                ExpressionAttributeNames={
                    '#status': 'status',
                    '#timestamp': 'timestamp'
                },
                ExpressionAttributeValues={
                    ':status': 'notified',
                    ':fifteen_min_ago': fifteen_minutes_ago
                },
                Select='COUNT'
            )
            recent_orders = response.get('Count', 0)
            print(f"Recent orders (last 15 min): {recent_orders}")
        except Exception as e:
            print(f"Error counting recent orders: {str(e)}")
            # Fallback: use Lambda invocations as proxy
            payment_invocations = lambda_metrics.get('OrderFulfillment-PaymentProcessor', {}).get('invocations', 0)
            recent_orders = payment_invocations
        
        orders_per_minute = round(recent_orders / 15, 2) if recent_orders > 0 else 0

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET,OPTIONS',
            },
            'body': json.dumps({
                'totalOrders': total_orders,
                'statusCounts': status_counts,
                'ordersPerMinute': orders_per_minute,
                'lambdaMetrics': lambda_metrics,
                'timestamp': datetime.utcnow().isoformat()
            }, default=decimal_default)
        }

    except Exception as e:
        print(f"Error fetching metrics: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            'body': json.dumps({'error': str(e)})
        }

