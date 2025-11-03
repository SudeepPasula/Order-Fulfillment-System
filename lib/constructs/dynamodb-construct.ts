import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';
import { config } from '../config';

export interface DynamoDBConstructProps {
  tableName: string;
}

/**
 * DynamoDB construct for storing completed orders
 * 
 * Schema:
 * - orderId (String, Partition Key): Unique order identifier
 * - timestamp (Number, Sort Key): Unix timestamp for ordering
 * - status (String): Order status (payment_complete, shipped, notified)
 * - customerEmail (String): Customer email address
 * - totalAmount (Number): Order total amount
 * - items (List): Order items
 * - paymentProcessedAt (Number): Payment processing timestamp
 * - shippedAt (Number): Shipping timestamp
 * - notifiedAt (Number): Notification timestamp
 */
export class DynamoDBConstruct extends Construct {
  public readonly table: dynamodb.Table;

  constructor(scope: Construct, id: string, props: DynamoDBConstructProps) {
    super(scope, id);

    // Create DynamoDB table with on-demand billing for demo
    // Switch to provisioned for production with auto-scaling
    this.table = new dynamodb.Table(this, 'OrdersTable', {
      tableName: props.tableName,
      partitionKey: {
        name: 'orderId',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'timestamp',
        type: dynamodb.AttributeType.NUMBER,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST, // On-demand for demo
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For demo only - use RETAIN in production
      pointInTimeRecovery: true, // Production best practice
      encryption: dynamodb.TableEncryption.AWS_MANAGED, // Encryption at rest
      stream: dynamodb.StreamViewType.NEW_AND_OLD_IMAGES, // Enable streams for future analytics

      // Time to Live attribute for automatic data cleanup (optional)
      timeToLiveAttribute: 'ttl',
    });

    // Global Secondary Index for querying by status
    this.table.addGlobalSecondaryIndex({
      indexName: 'StatusIndex',
      partitionKey: {
        name: 'status',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'timestamp',
        type: dynamodb.AttributeType.NUMBER,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Global Secondary Index for querying by customer email
    this.table.addGlobalSecondaryIndex({
      indexName: 'CustomerEmailIndex',
      partitionKey: {
        name: 'customerEmail',
        type: dynamodb.AttributeType.STRING,
      },
      sortKey: {
        name: 'timestamp',
        type: dynamodb.AttributeType.NUMBER,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Output table name for reference
    new cdk.CfnOutput(this, 'TableName', {
      value: this.table.tableName,
      description: 'DynamoDB Orders Table Name',
      exportName: 'OrdersTableName',
    });

    // Output table ARN
    new cdk.CfnOutput(this, 'TableArn', {
      value: this.table.tableArn,
      description: 'DynamoDB Orders Table ARN',
      exportName: 'OrdersTableArn',
    });
  }
}
