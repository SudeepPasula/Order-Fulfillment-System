"""
Notification Processor Lambda Function

Responsibilities:
1. Receive notifications from SNS topic
2. Log order completion
3. Save final order to DynamoDB
4. Update Redis cache with final status
5. Send customer notifications (email, SMS, etc.)

Event Flow: SNS Topic → Notification Processor → DynamoDB
"""

import json
import os
import time
from typing import Dict, Any
from decimal import Decimal
import boto3
import redis
from aws_lambda_powertools import Logger, Tracer, Metrics
from aws_lambda_powertools.utilities.typing import LambdaContext
from aws_lambda_powertools.utilities.data_classes import SNSEvent

# Initialize AWS Lambda Powertools
logger = Logger(service="NotificationProcessor")
tracer = Tracer(service="NotificationProcessor")
metrics = Metrics(namespace="OrderFulfillment", service="NotificationProcessor")

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')

# Environment variables
DYNAMODB_TABLE_NAME = os.environ['DYNAMODB_TABLE_NAME']
REDIS_ENDPOINT = os.environ['REDIS_ENDPOINT']
REDIS_PORT = int(os.environ['REDIS_PORT'])

# Initialize DynamoDB table
table = dynamodb.Table(DYNAMODB_TABLE_NAME)

# Initialize Redis client (singleton pattern)
redis_client = None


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


def convert_floats_to_decimal(obj):
    """
    Convert floats to Decimal for DynamoDB
    DynamoDB doesn't support float types, only Decimal
    """
    if isinstance(obj, list):
        return [convert_floats_to_decimal(item) for item in obj]
    elif isinstance(obj, dict):
        return {key: convert_floats_to_decimal(value) for key, value in obj.items()}
    elif isinstance(obj, float):
        return Decimal(str(obj))
    else:
        return obj


@tracer.capture_method
def save_to_dynamodb(order: Dict[str, Any]) -> bool:
    """
    Save completed order to DynamoDB
    
    Schema:
    - orderId (String, PK): Unique order identifier
    - timestamp (Number, SK): Unix timestamp
    - status (String): Order status
    - customerEmail (String): Customer email
    - totalAmount (Number): Order total
    - items (List): Order items
    - shippingInfo (Map): Shipping details
    - paymentProcessedAt (Number): Payment timestamp
    - shippedAt (Number): Shipping timestamp
    - notifiedAt (Number): Notification timestamp
    - ttl (Number): TTL for automatic cleanup (30 days)
    """
    try:
        # Add notification timestamp
        order['notifiedAt'] = int(time.time())
        order['status'] = 'notified'
        
        # Add TTL (30 days from now)
        order['ttl'] = int(time.time()) + (30 * 86400)
        
        # Convert floats to Decimal for DynamoDB
        order_for_db = convert_floats_to_decimal(order)
        
        # Save to DynamoDB
        response = table.put_item(Item=order_for_db)
        
        logger.info("Order saved to DynamoDB", extra={
            "orderId": order['orderId'],
            "timestamp": order['timestamp']
        })
        
        metrics.add_metric(name="OrdersSavedToDynamoDB", unit="Count", value=1)
        return True
        
    except Exception as e:
        logger.error(f"Failed to save order to DynamoDB: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        metrics.add_metric(name="DynamoDBSaveErrors", unit="Count", value=1)
        raise  # Re-raise to trigger retry


@tracer.capture_method
def update_redis_cache(order: Dict[str, Any]) -> bool:
    """
    Update order status in Redis cache
    """
    try:
        redis_conn = get_redis_client()
        
        # Update status
        order['status'] = 'notified'
        order['notifiedAt'] = int(time.time())
        
        # Update cache
        cache_key = f"order:{order['orderId']}"
        redis_conn.setex(
            cache_key,
            3600,  # 1 hour TTL
            json.dumps(order, default=str)
        )
        
        logger.info("Order status updated in Redis", extra={
            "orderId": order['orderId'],
            "status": "notified"
        })
        
        metrics.add_metric(name="CacheUpdates", unit="Count", value=1)
        return True
        
    except Exception as e:
        logger.error(f"Failed to update Redis cache: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        metrics.add_metric(name="CacheUpdateErrors", unit="Count", value=1)
        # Don't fail if cache update fails
        return False


@tracer.capture_method
def send_customer_notification(order: Dict[str, Any]) -> bool:
    """
    Send notification to customer
    
    In production, this would:
    - Send email via SES, SendGrid, etc.
    - Send SMS via SNS, Twilio, etc.
    - Send push notification
    - Create webhook event
    
    For demo: Just log the notification
    """
    try:
        notification_message = {
            "to": order['customerEmail'],
            "subject": f"Your order {order['orderId']} has been shipped!",
            "body": {
                "orderId": order['orderId'],
                "trackingNumber": order.get('shippingInfo', {}).get('trackingNumber'),
                "carrier": order.get('shippingInfo', {}).get('shippingCarrier'),
                "estimatedDelivery": order.get('shippingInfo', {}).get('estimatedDelivery'),
            }
        }
        
        logger.info("Customer notification sent", extra={
            "orderId": order['orderId'],
            "customerEmail": order['customerEmail'],
            "notification": notification_message
        })
        
        metrics.add_metric(name="CustomerNotificationsSent", unit="Count", value=1)
        return True
        
    except Exception as e:
        logger.error(f"Failed to send customer notification: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        metrics.add_metric(name="NotificationErrors", unit="Count", value=1)
        # Don't fail if notification fails
        return False


@logger.inject_lambda_context
@tracer.capture_lambda_handler
@metrics.log_metrics(capture_cold_start_metric=True)
def handler(event: Dict[str, Any], context: LambdaContext) -> Dict[str, Any]:
    """
    Lambda handler for notification processing
    
    Receives SNS events with order information
    """
    try:
        # Parse SNS event
        sns_event = SNSEvent(event)
        
        record_count = 0
        for record in sns_event.records:
            record_count += 1
            
            # Parse order from SNS message
            message = json.loads(record.sns.message)
            order_id = message.get('orderId', 'unknown')
            
            logger.info("Processing notification", extra={
                "orderId": order_id,
                "messageId": record.sns.message_id
            })
            
            # Retrieve full order from Redis (if available)
            try:
                redis_conn = get_redis_client()
                cache_key = f"order:{order_id}"
                cached_order = redis_conn.get(cache_key)
                
                if cached_order:
                    order = json.loads(cached_order)
                    logger.info("Order retrieved from cache", extra={"orderId": order_id})
                else:
                    # Use message data if not in cache
                    order = message
                    logger.warning("Order not in cache, using message data", extra={"orderId": order_id})
            except Exception as e:
                logger.warning(f"Failed to retrieve from cache: {str(e)}", extra={"orderId": order_id})
                order = message
            
            # Save to DynamoDB (critical - must succeed)
            save_to_dynamodb(order)
            
            # Update Redis cache (non-critical)
            update_redis_cache(order)
            
            # Send customer notification (non-critical)
            send_customer_notification(order)
            
            logger.info("Notification processed successfully", extra={"orderId": order_id})
            metrics.add_metric(name="NotificationsProcessed", unit="Count", value=1)
        
        return {
            "statusCode": 200,
            "body": json.dumps({
                "message": "Notifications processed successfully",
                "recordCount": record_count
            })
        }
        
    except Exception as e:
        logger.error(f"Error processing notification: {str(e)}", extra={
            "error": str(e),
            "event": event
        })
        metrics.add_metric(name="NotificationProcessingErrors", unit="Count", value=1)
        
        # Re-raise to trigger retry
        raise
