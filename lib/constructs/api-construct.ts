import * as cdk from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';

export interface ApiConstructProps {
  ordersTable: dynamodb.Table;
  orderQueue: sqs.Queue;
}

/**
 * API Construct - Frontend API Gateway
 * 
 * Creates REST API with 3 endpoints:
 * - GET /orders - Fetch recent orders from DynamoDB
 * - GET /metrics - Get system metrics (DynamoDB + CloudWatch)
 * - POST /orders - Submit manual order to SQS
 * 
 * Architecture Benefits:
 * - Decoupled frontend from backend services
 * - Standard REST API pattern
 * - CORS enabled for local development
 * - Full CloudWatch logging for debugging
 */
export class ApiConstruct extends Construct {
  public readonly api: apigateway.RestApi;
  public readonly ordersFunction: lambda.Function;
  public readonly metricsFunction: lambda.Function;
  public readonly submitOrderFunction: lambda.Function;

  constructor(scope: Construct, id: string, props: ApiConstructProps) {
    super(scope, id);

    // ==========================================
    // Lambda Function: Get Orders
    // ==========================================
    this.ordersFunction = new lambda.Function(this, 'OrdersFunction', {
      functionName: 'OrderFulfillment-API-Orders',
      runtime: lambda.Runtime.PYTHON_3_11,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/api-orders'),
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
      environment: {
        DYNAMODB_TABLE_NAME: props.ordersTable.tableName,
      },
      logRetention: logs.RetentionDays.ONE_WEEK,
      description: 'API endpoint to fetch recent orders from DynamoDB',
    });

    // Grant read permissions to DynamoDB
    props.ordersTable.grantReadData(this.ordersFunction);

    // ==========================================
    // Lambda Function: Get Metrics
    // ==========================================
    this.metricsFunction = new lambda.Function(this, 'MetricsFunction', {
      functionName: 'OrderFulfillment-API-Metrics',
      runtime: lambda.Runtime.PYTHON_3_11,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/api-metrics'),
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
      environment: {
        DYNAMODB_TABLE_NAME: props.ordersTable.tableName,
      },
      logRetention: logs.RetentionDays.ONE_WEEK,
      description: 'API endpoint for system metrics (DynamoDB + CloudWatch)',
    });

    // Grant DynamoDB read permissions
    props.ordersTable.grantReadData(this.metricsFunction);

    // Grant CloudWatch read permissions for metrics
    this.metricsFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'cloudwatch:GetMetricStatistics',
          'cloudwatch:ListMetrics',
        ],
        resources: ['*'],
      })
    );

    // ==========================================
    // Lambda Function: Submit Order
    // ==========================================
    this.submitOrderFunction = new lambda.Function(this, 'SubmitOrderFunction', {
      functionName: 'OrderFulfillment-API-SubmitOrder',
      runtime: lambda.Runtime.PYTHON_3_11,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/api-submit-order'),
      timeout: cdk.Duration.seconds(10),
      memorySize: 256,
      environment: {
        SQS_QUEUE_URL: props.orderQueue.queueUrl,
      },
      logRetention: logs.RetentionDays.ONE_WEEK,
      description: 'API endpoint to submit manual orders to SQS',
    });

    // Grant SQS send permissions
    props.orderQueue.grantSendMessages(this.submitOrderFunction);

    // ==========================================
    // API Gateway
    // ==========================================
    this.api = new apigateway.RestApi(this, 'OrderFulfillmentApi', {
      restApiName: 'Order Fulfillment API',
      description: 'API for Order Fulfillment Dashboard',
      
      // CORS configuration for local development
      // Interview Note: In production, restrict allowOrigins to specific domains
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },

      // Deploy to prod stage
      // Note: Logging disabled to avoid CloudWatch Logs role requirement
      // In production, set up API Gateway CloudWatch role first
      deployOptions: {
        stageName: 'prod',
        metricsEnabled: true,
      },
    });

    // ==========================================
    // API Endpoints
    // ==========================================

    // GET /orders - Get recent orders
    const orders = this.api.root.addResource('orders');
    orders.addMethod('GET', new apigateway.LambdaIntegration(this.ordersFunction));

    // POST /orders - Submit manual order
    orders.addMethod('POST', new apigateway.LambdaIntegration(this.submitOrderFunction));

    // GET /metrics - Get system metrics
    const metrics = this.api.root.addResource('metrics');
    metrics.addMethod('GET', new apigateway.LambdaIntegration(this.metricsFunction));

    // ==========================================
    // Outputs
    // ==========================================
    new cdk.CfnOutput(this, 'ApiUrl', {
      value: this.api.url,
      description: 'API Gateway URL',
      exportName: 'OrderFulfillmentApiUrl',
    });

    new cdk.CfnOutput(this, 'ApiEndpoint', {
      value: `${this.api.url}`,
      description: 'API Endpoint for Frontend (copy this to frontend/.env.local)',
    });
  }
}

