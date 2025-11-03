"""
API Lambda: Submit Manual Order
Sends order directly to SQS queue for processing

Endpoint: POST /orders
Body: {
    "customerEmail": "user@example.com",
    "customerName": "John Doe",
    "items": [{"productId": "ABC", "name": "Product", "price": 99.99, "quantity": 1}],
    "totalAmount": 99.99
}

Interview Notes:
- Validates required fields before sending to SQS
- Generates unique orderId (UUID)
- Marks source as 'dashboard' for tracking
- Uses SQS message attributes for routing/filtering
- Decoupled from processing pipeline (just enqueues)
- Idempotent design - safe to retry
"""

import json
import os
import time
import uuid
import boto3

sqs = boto3.client('sqs')
SQS_QUEUE_URL = os.environ['SQS_QUEUE_URL']


def handler(event, context):
    """
    POST /orders
    Body: {
        "customerEmail": "user@example.com",
        "customerName": "John Doe",
        "items": [{"productId": "ABC", "productName": "Product", "price": 99.99, "quantity": 1, "itemTotal": 99.99}],
        "totalAmount": 99.99
    }
    """
    try:
        # Parse request body
        body = json.loads(event.get('body', '{}'))
        print(f"Received order submission: {json.dumps(body)}")

        # Validate required fields
        required_fields = ['customerEmail', 'customerName', 'items', 'totalAmount']
        for field in required_fields:
            if field not in body:
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                    },
                    'body': json.dumps({
                        'error': f'Missing required field: {field}'
                    })
                }

        # Validate items array is not empty
        if not body['items'] or len(body['items']) == 0:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                },
                'body': json.dumps({
                    'error': 'Order must contain at least one item'
                })
            }

        # Create order with same structure as ECS generator
        order = {
            'orderId': str(uuid.uuid4()),
            'timestamp': int(time.time()),
            'customerEmail': body['customerEmail'],
            'customerName': body['customerName'],
            'shippingAddress': {
                'street': body.get('shippingAddress', {}).get('street', '123 Dashboard St'),
                'city': body.get('shippingAddress', {}).get('city', 'Manual City'),
                'state': body.get('shippingAddress', {}).get('state', 'CA'),
                'zipCode': body.get('shippingAddress', {}).get('zipCode', '90210'),
                'country': body.get('shippingAddress', {}).get('country', 'USA')
            },
            'items': body['items'],
            'totalAmount': body['totalAmount'],
            'currency': 'USD',
            'paymentMethod': body.get('paymentMethod', 'manual_submission'),
            'status': 'pending',
            'source': 'dashboard',
            'generatedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
        }

        print(f"Created order: {order['orderId']}")

        # Send to SQS (same queue as ECS generator)
        response = sqs.send_message(
            QueueUrl=SQS_QUEUE_URL,
            MessageBody=json.dumps(order),
            MessageAttributes={
                'orderId': {
                    'StringValue': order['orderId'],
                    'DataType': 'String'
                },
                'source': {
                    'StringValue': 'dashboard',
                    'DataType': 'String'
                }
            }
        )

        print(f"Order sent to SQS: MessageId={response['MessageId']}")

        return {
            'statusCode': 201,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST,OPTIONS',
            },
            'body': json.dumps({
                'orderId': order['orderId'],
                'message': 'Order submitted successfully',
                'messageId': response['MessageId']
            })
        }

    except json.JSONDecodeError:
        return {
            'statusCode': 400,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            'body': json.dumps({'error': 'Invalid JSON in request body'})
        }
    except Exception as e:
        print(f"Error submitting order: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            'body': json.dumps({'error': str(e)})
        }

