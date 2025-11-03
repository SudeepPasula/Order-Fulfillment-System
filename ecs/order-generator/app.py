"""
Order Generator Service (ECS Fargate)

Responsibilities:
1. Generate mock orders continuously
2. Send orders to SQS queue
3. Implement configurable order generation rate
4. Handle errors and retries
5. Provide health checks

This service runs as a long-lived container in ECS Fargate
"""

import json
import os
import time
import random
import uuid
import signal
import sys
from typing import Dict, List, Any
from datetime import datetime
import boto3
from faker import Faker
import logging

# Configure logging - Force output to stdout for CloudWatch
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    stream=sys.stdout,  # Explicitly use stdout
    force=True  # Override any existing config
)
logger = logging.getLogger(__name__)

# Force unbuffered output
sys.stdout = os.fdopen(sys.stdout.fileno(), 'w', buffering=1)  # Line buffering

# Initialize Faker for generating realistic data
fake = Faker()

# Environment variables
SQS_QUEUE_URL = os.environ.get('SQS_QUEUE_URL')
ORDER_GENERATION_INTERVAL = int(os.environ.get('ORDER_GENERATION_INTERVAL', 7))
AWS_REGION = os.environ.get('AWS_REGION', 'us-east-1')

# Initialize AWS SQS client with region
sqs = boto3.client('sqs', region_name=AWS_REGION)

# Product catalog for generating orders
PRODUCT_CATALOG = [
    {"id": "LAPTOP-001", "name": "ThinkPad X1 Carbon", "price": 1299.99, "category": "Electronics"},
    {"id": "PHONE-001", "name": "iPhone 15 Pro", "price": 999.99, "category": "Electronics"},
    {"id": "TABLET-001", "name": "iPad Air", "price": 599.99, "category": "Electronics"},
    {"id": "WATCH-001", "name": "Apple Watch Series 9", "price": 399.99, "category": "Electronics"},
    {"id": "HEADPHONE-001", "name": "Sony WH-1000XM5", "price": 349.99, "category": "Electronics"},
    {"id": "CAMERA-001", "name": "Canon EOS R5", "price": 3899.99, "category": "Electronics"},
    {"id": "BOOK-001", "name": "System Design Interview", "price": 39.99, "category": "Books"},
    {"id": "BOOK-002", "name": "Clean Code", "price": 44.99, "category": "Books"},
    {"id": "DESK-001", "name": "Standing Desk", "price": 499.99, "category": "Furniture"},
    {"id": "CHAIR-001", "name": "Ergonomic Office Chair", "price": 399.99, "category": "Furniture"},
]

# Global flag for graceful shutdown
shutdown_flag = False


def signal_handler(signum, frame):
    """Handle shutdown signals gracefully"""
    global shutdown_flag
    logger.info(f"Received signal {signum}, initiating graceful shutdown...")
    shutdown_flag = True


# Register signal handlers
signal.signal(signal.SIGTERM, signal_handler)
signal.signal(signal.SIGINT, signal_handler)


def generate_order() -> Dict[str, Any]:
    """
    Generate a realistic mock order
    
    Returns:
        Dict containing order details
    """
    # Generate random number of items (1-5)
    num_items = random.randint(1, 5)
    items = random.sample(PRODUCT_CATALOG, num_items)
    
    # Calculate quantities and total
    order_items = []
    total_amount = 0.0
    
    for item in items:
        quantity = random.randint(1, 3)
        item_total = item['price'] * quantity
        total_amount += item_total
        
        order_items.append({
            "productId": item['id'],
            "productName": item['name'],
            "category": item['category'],
            "price": item['price'],
            "quantity": quantity,
            "itemTotal": round(item_total, 2)
        })
    
    # Generate order
    order = {
        "orderId": str(uuid.uuid4()),
        "timestamp": int(time.time()),
        "customerEmail": fake.email(),
        "customerName": fake.name(),
        "shippingAddress": {
            "street": fake.street_address(),
            "city": fake.city(),
            "state": fake.state_abbr(),
            "zipCode": fake.zipcode(),
            "country": "USA"
        },
        "items": order_items,
        "totalAmount": round(total_amount, 2),
        "currency": "USD",
        "paymentMethod": random.choice(["credit_card", "debit_card", "paypal"]),
        "status": "pending",
        "source": "ecs-order-generator",
        "generatedAt": datetime.utcnow().isoformat() + "Z"
    }
    
    return order


def send_order_to_sqs(order: Dict[str, Any]) -> bool:
    """
    Send order to SQS queue
    
    Args:
        order: Order dictionary to send
        
    Returns:
        bool: True if successful, False otherwise
    """
    try:
        response = sqs.send_message(
            QueueUrl=SQS_QUEUE_URL,
            MessageBody=json.dumps(order, default=str),
            MessageAttributes={
                'orderId': {
                    'StringValue': order['orderId'],
                    'DataType': 'String'
                },
                'timestamp': {
                    'StringValue': str(order['timestamp']),
                    'DataType': 'Number'
                }
            }
        )
        
        logger.info(f"Order sent to SQS", extra={
            "orderId": order['orderId'],
            "messageId": response['MessageId'],
            "totalAmount": order['totalAmount'],
            "itemCount": len(order['items'])
        })
        
        return True
        
    except Exception as e:
        logger.error(f"Failed to send order to SQS: {str(e)}", extra={
            "orderId": order.get('orderId'),
            "error": str(e)
        })
        return False


def generate_and_send_orders():
    """
    Main loop to generate and send orders continuously
    """
    logger.info("Order Generator started", extra={
        "queueUrl": SQS_QUEUE_URL,
        "interval": ORDER_GENERATION_INTERVAL,
        "region": AWS_REGION
    })
    
    order_count = 0
    success_count = 0
    failure_count = 0
    
    while not shutdown_flag:
        try:
            # Generate order
            order = generate_order()
            order_count += 1
            
            # Send to SQS
            if send_order_to_sqs(order):
                success_count += 1
            else:
                failure_count += 1
            
            # Log statistics periodically
            if order_count % 10 == 0:
                logger.info("Order generation statistics", extra={
                    "totalOrders": order_count,
                    "successfulOrders": success_count,
                    "failedOrders": failure_count,
                    "successRate": f"{(success_count/order_count)*100:.2f}%"
                })
            
            # Wait before generating next order
            # Add some randomness (±2 seconds) to avoid perfectly synchronized bursts
            sleep_time = ORDER_GENERATION_INTERVAL + random.uniform(-2, 2)
            sleep_time = max(1, sleep_time)  # Minimum 1 second
            
            time.sleep(sleep_time)
            
        except Exception as e:
            logger.error(f"Error in order generation loop: {str(e)}", extra={
                "error": str(e)
            })
            failure_count += 1
            time.sleep(5)  # Wait before retrying
    
    # Graceful shutdown
    logger.info("Order Generator shutting down gracefully", extra={
        "totalOrders": order_count,
        "successfulOrders": success_count,
        "failedOrders": failure_count
    })


def health_check() -> bool:
    """
    Perform health check
    
    In production, this would:
    - Check SQS connectivity
    - Verify AWS credentials
    - Check system resources
    
    Returns:
        bool: True if healthy, False otherwise
    """
    try:
        # Basic check: verify SQS queue exists
        sqs.get_queue_attributes(
            QueueUrl=SQS_QUEUE_URL,
            AttributeNames=['QueueArn']
        )
        return True
    except Exception as e:
        logger.error(f"Health check failed: {str(e)}")
        return False


def main():
    """
    Main entry point
    """
    # Print startup banner (this will definitely show in logs)
    print("=" * 60)
    print("🚀 ORDER GENERATOR SERVICE STARTING")
    print("=" * 60)
    print(f"Python version: {sys.version}")
    print(f"SQS Queue URL: {SQS_QUEUE_URL}")
    print(f"Order Interval: {ORDER_GENERATION_INTERVAL} seconds")
    print(f"AWS Region: {AWS_REGION}")
    print("=" * 60)
    sys.stdout.flush()
    
    logger.info("Order Generator Service Starting")
    logger.info(f"Configuration: SQS_QUEUE_URL={SQS_QUEUE_URL}, INTERVAL={ORDER_GENERATION_INTERVAL}, REGION={AWS_REGION}")
    
    # Validate configuration
    if not SQS_QUEUE_URL:
        logger.error("SQS_QUEUE_URL environment variable is not set")
        print("❌ ERROR: SQS_QUEUE_URL not set!")
        sys.stdout.flush()
        sys.exit(1)
    
    # Perform initial health check
    logger.info("Performing initial health check...")
    print("🔍 Running health check...")
    sys.stdout.flush()
    
    try:
        if not health_check():
            logger.warning("Initial health check failed, but continuing anyway for debugging")
            print("⚠️  Health check failed, but continuing...")
        else:
            logger.info("Health check passed")
            print("✅ Health check passed")
    except Exception as e:
        logger.warning(f"Health check threw exception, but continuing anyway: {e}")
        print(f"⚠️  Health check exception: {e}")
    
    sys.stdout.flush()
    
    logger.info("Starting order generation")
    print("🎯 Starting order generation loop...")
    sys.stdout.flush()
    
    # Start order generation
    try:
        generate_and_send_orders()
    except Exception as e:
        logger.error(f"Fatal error in order generator: {str(e)}")
        print(f"❌ FATAL ERROR: {str(e)}")
        sys.stdout.flush()
        sys.exit(1)


if __name__ == "__main__":
    main()
