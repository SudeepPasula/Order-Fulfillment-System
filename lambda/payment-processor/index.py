"""
Payment Processor Lambda Function

Responsibilities:
1. Receive orders from SQS queue
2. Validate payment information
3. Cache order in Redis for fast lookups
4. Invoke shipping processor Lambda
5. Handle errors and implement retries

Event Flow: SQS → Payment Processor → Shipping Processor
"""

import json
import os
import time
import uuid
from typing import Dict, List, Any
from decimal import Decimal
import boto3
import redis
from aws_lambda_powertools import Logger, Tracer, Metrics
from aws_lambda_powertools.utilities.batch import (
    BatchProcessor,
    EventType,
    process_partial_response,
)
from aws_lambda_powertools.utilities.data_classes.sqs_event import SQSRecord

# Initialize AWS Lambda Powertools
logger = Logger(service="PaymentProcessor")
tracer = Tracer(service="PaymentProcessor")
metrics = Metrics(namespace="OrderFulfillment", service="PaymentProcessor")

# Initialize AWS clients
lambda_client = boto3.client('lambda')

# Environment variables
SHIPPING_LAMBDA_NAME = os.environ['SHIPPING_LAMBDA_NAME']
REDIS_ENDPOINT = os.environ['REDIS_ENDPOINT']
REDIS_PORT = int(os.environ['REDIS_PORT'])
DYNAMODB_TABLE_NAME = os.environ['DYNAMODB_TABLE_NAME']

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


@tracer.capture_method
def validate_payment(order: Dict[str, Any]) -> bool:
    """
    Validate payment information
    
    In production, this would:
    - Call payment gateway API (Stripe, Square, etc.)
    - Verify card details
    - Check for fraud
    - Process authorization hold
    
    For demo: Simple validation of required fields
    """
    required_fields = ['orderId', 'customerEmail', 'totalAmount', 'items']
    
    # Check all required fields exist
    for field in required_fields:
        if field not in order:
            logger.error(f"Missing required field: {field}", extra={"order": order})
            return False
    
    # Validate total amount is positive
    if float(order['totalAmount']) <= 0:
        logger.error("Invalid total amount", extra={"totalAmount": order['totalAmount']})
        return False
    
    # Validate email format (basic check)
    if '@' not in order['customerEmail']:
        logger.error("Invalid email format", extra={"email": order['customerEmail']})
        return False
    
    # Validate items list is not empty
    if not order['items'] or len(order['items']) == 0:
        logger.error("Order has no items", extra={"order": order})
        return False
    
    # Simulate payment processing delay
    time.sleep(0.1)
    
    logger.info("Payment validated successfully", extra={"orderId": order['orderId']})
    return True


@tracer.capture_method
def cache_order_in_redis(order: Dict[str, Any]) -> bool:
    """
    Cache order in Redis for fast lookups
    
    Key pattern: order:{orderId}
    TTL: 1 hour (3600 seconds)
    """
    try:
        redis_conn = get_redis_client()
        
        # Add payment processing timestamp
        order['paymentProcessedAt'] = int(time.time())
        order['status'] = 'payment_complete'
        
        # Cache order data
        cache_key = f"order:{order['orderId']}"
        redis_conn.setex(
            cache_key,
            3600,  # 1 hour TTL
            json.dumps(order, default=str)
        )
        
        logger.info("Order cached in Redis", extra={
            "orderId": order['orderId'],
            "cacheKey": cache_key
        })
        
        metrics.add_metric(name="OrdersCached", unit="Count", value=1)
        return True
        
    except Exception as e:
        logger.error(f"Failed to cache order in Redis: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        metrics.add_metric(name="CacheErrors", unit="Count", value=1)
        # Don't fail the entire process if caching fails
        return False


@tracer.capture_method
def invoke_shipping_processor(order: Dict[str, Any]) -> bool:
    """
    Invoke shipping processor Lambda asynchronously
    
    InvocationType: 'Event' for async invocation
    This ensures payment processor doesn't wait for shipping to complete
    """
    try:
        response = lambda_client.invoke(
            FunctionName=SHIPPING_LAMBDA_NAME,
            InvocationType='Event',  # Async invocation
            Payload=json.dumps(order, default=str)
        )
        
        logger.info("Shipping processor invoked", extra={
            "orderId": order['orderId'],
            "statusCode": response['StatusCode']
        })
        
        metrics.add_metric(name="ShippingInvocations", unit="Count", value=1)
        return True
        
    except Exception as e:
        logger.error(f"Failed to invoke shipping processor: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        metrics.add_metric(name="ShippingInvocationErrors", unit="Count", value=1)
        raise  # Re-raise to trigger retry


@tracer.capture_method
def process_order(record: SQSRecord) -> Dict[str, Any]:
    """
    Process a single order from SQS
    
    Steps:
    1. Parse order from SQS message
    2. Validate payment
    3. Cache in Redis
    4. Invoke shipping processor
    """
    try:
        # Parse order from message body
        order = json.loads(record.body)
        order_id = order.get('orderId', 'unknown')
        
        logger.info("Processing order", extra={"orderId": order_id})
        
        # Validate payment
        if not validate_payment(order):
            logger.error("Payment validation failed", extra={"orderId": order_id})
            metrics.add_metric(name="PaymentValidationFailed", unit="Count", value=1)
            raise ValueError(f"Payment validation failed for order {order_id}")
        
        metrics.add_metric(name="PaymentValidationSuccess", unit="Count", value=1)
        
        # Cache order in Redis (non-blocking)
        cache_order_in_redis(order)
        
        # Invoke shipping processor
        invoke_shipping_processor(order)
        
        logger.info("Order processed successfully", extra={"orderId": order_id})
        metrics.add_metric(name="OrdersProcessed", unit="Count", value=1)
        
        return {"statusCode": 200, "orderId": order_id}
        
    except Exception as e:
        logger.error(f"Error processing order: {str(e)}", extra={
            "error": str(e),
            "record": record.body
        })
        metrics.add_metric(name="ProcessingErrors", unit="Count", value=1)
        raise  # Re-raise to trigger SQS retry


# Initialize batch processor
processor = BatchProcessor(event_type=EventType.SQS)


@logger.inject_lambda_context
@tracer.capture_lambda_handler
@metrics.log_metrics(capture_cold_start_metric=True)
def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Lambda handler for payment processing
    
    Handles batches of SQS messages with partial batch failure support
    This allows successful messages to be removed from queue while failed
    messages are retried or sent to DLQ
    """
    logger.info("Payment processor invoked", extra={
        "recordCount": len(event.get('Records', []))
    })
    
    # Process batch with partial failure handling
    return process_partial_response(
        event=event,
        record_handler=process_order,
        processor=processor,
        context=context,
    )
