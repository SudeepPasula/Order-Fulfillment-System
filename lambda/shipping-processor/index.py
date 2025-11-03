"""
Shipping Processor Lambda Function

Responsibilities:
1. Receive order from payment processor
2. Assign shipping method and carrier
3. Calculate shipping costs
4. Update order status in Redis
5. Publish notification to SNS topic
6. Handle errors with retries

Event Flow: Payment Processor → Shipping Processor → SNS Topic
"""

import json
import os
import time
import random
from typing import Dict, Any
import boto3
import redis
from aws_lambda_powertools import Logger, Tracer, Metrics
from aws_lambda_powertools.utilities.typing import LambdaContext

# Initialize AWS Lambda Powertools
logger = Logger(service="ShippingProcessor")
tracer = Tracer(service="ShippingProcessor")
metrics = Metrics(namespace="OrderFulfillment", service="ShippingProcessor")

# Initialize AWS clients
sns_client = boto3.client('sns')

# Environment variables
SNS_TOPIC_ARN = os.environ['SNS_TOPIC_ARN']
REDIS_ENDPOINT = os.environ['REDIS_ENDPOINT']
REDIS_PORT = int(os.environ['REDIS_PORT'])
DYNAMODB_TABLE_NAME = os.environ['DYNAMODB_TABLE_NAME']

# Initialize Redis client (singleton pattern)
redis_client = None

# Shipping carriers and methods
SHIPPING_CARRIERS = ['UPS', 'FedEx', 'USPS', 'DHL']
SHIPPING_METHODS = ['Standard', 'Express', 'Overnight']


def get_redis_client():
    """Get or create Redis client (singleton)"""
    global redis_client
    if redis_client is None:
        redis_client = redis.Redis(
            host=REDIS_ENDPOINT,
            port=REDIS_PORT,
            decode_responses=True,
            socket_timeout=5,
            socket_connect_timeout=5,
        )
    return redis_client


@tracer.capture_method
def assign_shipping(order: Dict[str, Any]) -> Dict[str, Any]:
    """
    Assign shipping method and carrier to order
    
    In production, this would:
    - Calculate shipping costs based on weight, destination, and method
    - Check carrier availability and delivery times
    - Optimize for cost and speed
    - Generate shipping labels
    
    For demo: Random assignment with simulated logic
    """
    total_amount = float(order['totalAmount'])
    
    # Determine shipping method based on order value
    if total_amount > 100:
        shipping_method = 'Express'
        shipping_cost = 15.99
    elif total_amount > 50:
        shipping_method = 'Standard'
        shipping_cost = 8.99
    else:
        shipping_method = 'Standard'
        shipping_cost = 5.99
    
    # Assign carrier (in production, based on availability and cost)
    shipping_carrier = random.choice(SHIPPING_CARRIERS)
    
    # Generate tracking number
    tracking_number = f"{shipping_carrier[:3].upper()}{random.randint(100000000, 999999999)}"
    
    # Calculate estimated delivery date (simplified)
    delivery_days = 3 if shipping_method == 'Standard' else 1
    estimated_delivery = int(time.time()) + (delivery_days * 86400)
    
    shipping_info = {
        'shippingMethod': shipping_method,
        'shippingCarrier': shipping_carrier,
        'shippingCost': shipping_cost,
        'trackingNumber': tracking_number,
        'estimatedDelivery': estimated_delivery,
        'shippedAt': int(time.time()),
    }
    
    logger.info("Shipping assigned", extra={
        "orderId": order['orderId'],
        "shippingInfo": shipping_info
    })
    
    metrics.add_metric(name="ShippingAssigned", unit="Count", value=1)
    # Note: ShippingCost is logged in shippingInfo extra field, not as a metric
    # CloudWatch Metrics doesn't have a currency unit type
    
    return shipping_info


@tracer.capture_method
def update_order_in_redis(order: Dict[str, Any], shipping_info: Dict[str, Any]) -> bool:
    """
    Update order in Redis cache with shipping information
    """
    try:
        redis_conn = get_redis_client()
        
        # Merge shipping info with order
        order.update(shipping_info)
        order['status'] = 'shipped'
        
        # Update cache
        cache_key = f"order:{order['orderId']}"
        redis_conn.setex(
            cache_key,
            3600,  # 1 hour TTL
            json.dumps(order, default=str)
        )
        
        logger.info("Order updated in Redis", extra={
            "orderId": order['orderId'],
            "status": "shipped"
        })
        
        metrics.add_metric(name="OrdersUpdatedInCache", unit="Count", value=1)
        return True
        
    except Exception as e:
        logger.error(f"Failed to update order in Redis: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        metrics.add_metric(name="CacheUpdateErrors", unit="Count", value=1)
        # Don't fail if cache update fails
        return False


@tracer.capture_method
def publish_to_sns(order: Dict[str, Any], shipping_info: Dict[str, Any]) -> bool:
    """
    Publish order notification to SNS topic
    
    SNS will fan-out to all subscribers:
    - Notification Lambda (saves to DynamoDB)
    - Future: Email service, SMS service, webhooks, etc.
    """
    try:
        # Prepare notification message
        # Prepare complete order for SNS (so notification processor has all data)
        # Add shipping info to the full order object
        order['shippingInfo'] = shipping_info
        order['status'] = 'shipped'
        order['shippedAt'] = int(time.time())
        
        message = order  # Send complete order, not just subset
        
        # Publish to SNS
        response = sns_client.publish(
            TopicArn=SNS_TOPIC_ARN,
            Message=json.dumps(message, default=str),
            Subject=f"Order {order['orderId']} Shipped",
            MessageAttributes={
                'orderId': {
                    'DataType': 'String',
                    'StringValue': order['orderId']
                },
                'status': {
                    'DataType': 'String',
                    'StringValue': 'shipped'
                }
            }
        )
        
        logger.info("Notification published to SNS", extra={
            "orderId": order['orderId'],
            "messageId": response['MessageId']
        })
        
        metrics.add_metric(name="NotificationsPublished", unit="Count", value=1)
        return True
        
    except Exception as e:
        logger.error(f"Failed to publish to SNS: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        metrics.add_metric(name="SNSPublishErrors", unit="Count", value=1)
        raise  # Re-raise to trigger retry


@logger.inject_lambda_context
@tracer.capture_lambda_handler
@metrics.log_metrics(capture_cold_start_metric=True)
def handler(event: Dict[str, Any], context: LambdaContext) -> Dict[str, Any]:
    """
    Lambda handler for shipping processing
    
    Receives order from payment processor via async invocation
    """
    try:
        # Parse order (event is the order object directly from payment processor)
        order = event
        order_id = order.get('orderId', 'unknown')
        
        logger.info("Processing shipping", extra={"orderId": order_id})
        
        # Assign shipping
        shipping_info = assign_shipping(order)
        
        # Update cache (non-blocking)
        update_order_in_redis(order, shipping_info)
        
        # Publish to SNS (blocking - critical path)
        publish_to_sns(order, shipping_info)
        
        logger.info("Shipping processed successfully", extra={"orderId": order_id})
        metrics.add_metric(name="ShippingProcessed", unit="Count", value=1)
        
        return {
            "statusCode": 200,
            "body": json.dumps({
                "orderId": order_id,
                "status": "shipped",
                "shippingInfo": shipping_info
            })
        }
        
    except Exception as e:
        logger.error(f"Error processing shipping: {str(e)}", extra={
            "error": str(e),
            "event": event
        })
        metrics.add_metric(name="ShippingErrors", unit="Count", value=1)
        
        return {
            "statusCode": 500,
            "body": json.dumps({
                "error": str(e),
                "orderId": event.get('orderId', 'unknown')
            })
        }
