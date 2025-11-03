import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';
import { config } from './config';
import { DynamoDBConstruct } from './constructs/dynamodb-construct';
import { SQSConstruct } from './constructs/sqs-construct';
import { SNSConstruct } from './constructs/sns-construct';
import { RedisConstruct } from './constructs/redis-construct';
import { LambdaConstruct } from './constructs/lambda-construct';
import { ECSConstruct } from './constructs/ecs-construct';
import { ApiConstruct } from './constructs/api-construct';
import { FrontendConstruct } from './constructs/frontend-construct';

/**
 * Main CDK Stack for Order Fulfillment Microservices System
 * 
 * Architecture Flow:
 * ECS Order Generator → SQS Queue → Lambda (Payment) → Lambda (Shipping) → SNS Topic → Lambda (Notify) → DynamoDB
 *                                         ↓
 *                                   Redis Cache
 * 
 * Key Features:
 * - Event-driven architecture with decoupled services
 * - Fault tolerance with DLQs and retries
 * - Performance optimization with Redis caching
 * - Full observability with CloudWatch
 * - Infrastructure as Code with CDK
 */
export class OrderFulfillmentStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ==========================================
    // VPC - Network Foundation
    // ==========================================
    const vpc = new ec2.Vpc(this, 'OrderFulfillmentVPC', {
      vpcName: 'OrderFulfillment-VPC',
      maxAzs: 2, // Use 2 AZs for high availability
      natGateways: 1, // 1 NAT Gateway to save costs (use 2+ in production)
      
      subnetConfiguration: [
        {
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
          cidrMask: 24,
        },
        {
          name: 'Private',
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
          cidrMask: 24,
        },
      ],
      
      // Enable DNS
      enableDnsHostnames: true,
      enableDnsSupport: true,
    });

    // ==========================================
    // SECURITY GROUP - Network Access Control
    // ==========================================
    const securityGroup = new ec2.SecurityGroup(this, 'OrderFulfillmentSG', {
      vpc,
      securityGroupName: 'OrderFulfillment-SG',
      description: 'Security group for Order Fulfillment services',
      allowAllOutbound: true, // Allow all outbound traffic
    });

    // Allow Redis access within VPC
    securityGroup.addIngressRule(
      securityGroup,
      ec2.Port.tcp(6379),
      'Allow Redis access within security group'
    );

    // ==========================================
    // DYNAMODB - Persistent Storage
    // ==========================================
    const dynamodbConstruct = new DynamoDBConstruct(this, 'DynamoDB', {
      tableName: config.dynamodb.tableName,
    });

    // ==========================================
    // SQS - Message Queue
    // ==========================================
    const sqsConstruct = new SQSConstruct(this, 'SQS', {
      queueName: config.sqs.orderQueueName,
      visibilityTimeout: cdk.Duration.seconds(config.sqs.visibilityTimeout),
      retentionPeriod: cdk.Duration.seconds(config.sqs.messageRetentionPeriod),
      maxReceiveCount: config.sqs.maxReceiveCount,
    });

    // ==========================================
    // SNS - Pub/Sub Notifications
    // ==========================================
    const snsConstruct = new SNSConstruct(this, 'SNS', {
      topicName: config.sns.notificationTopicName,
    });

    // Optional: Add email subscription for testing
    // snsConstruct.addEmailSubscription('your-email@example.com');

    // ==========================================
    // REDIS - Caching Layer
    // ==========================================
    const redisConstruct = new RedisConstruct(this, 'Redis', {
      vpc,
      securityGroup,
      nodeType: config.redis.nodeType,
      numCacheNodes: config.redis.numCacheNodes,
      engineVersion: config.redis.engineVersion,
    });

    // ==========================================
    // LAMBDA - Event Processors
    // ==========================================
    const lambdaConstruct = new LambdaConstruct(this, 'Lambda', {
      vpc,
      securityGroup,
      orderQueue: sqsConstruct.orderQueue,
      notificationTopic: snsConstruct.notificationTopic,
      ordersTable: dynamodbConstruct.table,
      redisEndpoint: redisConstruct.cacheEndpoint,
      redisPort: redisConstruct.cachePort,
    });

    // ==========================================
    // ECS - Order Generator Service
    // ==========================================
    const ecsConstruct = new ECSConstruct(this, 'ECS', {
      vpc,
      securityGroup,
      orderQueue: sqsConstruct.orderQueue,
      cpu: config.ecs.cpu,
      memoryLimitMiB: config.ecs.memoryLimitMiB,
      desiredCount: config.ecs.desiredCount,
      orderGenerationIntervalSeconds: config.ecs.orderGenerationIntervalSeconds,
    });

    // ==========================================
    // API - Frontend API Gateway
    // ==========================================
    const apiConstruct = new ApiConstruct(this, 'API', {
      ordersTable: dynamodbConstruct.table,
      orderQueue: sqsConstruct.orderQueue,
    });

    // ==========================================
    // FRONTEND - React Dashboard (S3 + CloudFront)
    // ==========================================
    // Uncomment when ready to deploy frontend:
    const frontendConstruct = new FrontendConstruct(this, 'Frontend');

    // ==========================================
    // CLOUDWATCH DASHBOARD - Observability
    // ==========================================
    const dashboard = new cdk.aws_cloudwatch.Dashboard(this, 'OrderFulfillmentDashboard', {
      dashboardName: 'OrderFulfillment-Dashboard',
    });

    // Add widgets for key metrics
    dashboard.addWidgets(
      new cdk.aws_cloudwatch.GraphWidget({
        title: 'SQS Queue Metrics',
        left: [
          sqsConstruct.orderQueue.metricApproximateNumberOfMessagesVisible(),
          sqsConstruct.orderQueue.metricNumberOfMessagesSent(),
          sqsConstruct.orderQueue.metricNumberOfMessagesReceived(),
        ],
      })
    );

    dashboard.addWidgets(
      new cdk.aws_cloudwatch.GraphWidget({
        title: 'Lambda Invocations',
        left: [
          lambdaConstruct.paymentProcessor.metricInvocations(),
          lambdaConstruct.shippingProcessor.metricInvocations(),
          lambdaConstruct.notificationProcessor.metricInvocations(),
        ],
      })
    );

    dashboard.addWidgets(
      new cdk.aws_cloudwatch.GraphWidget({
        title: 'Lambda Errors',
        left: [
          lambdaConstruct.paymentProcessor.metricErrors(),
          lambdaConstruct.shippingProcessor.metricErrors(),
          lambdaConstruct.notificationProcessor.metricErrors(),
        ],
      })
    );

    dashboard.addWidgets(
      new cdk.aws_cloudwatch.GraphWidget({
        title: 'ECS Service Metrics',
        left: [
          ecsConstruct.service.metricCpuUtilization(),
          ecsConstruct.service.metricMemoryUtilization(),
        ],
      })
    );

    // ==========================================
    // STACK OUTPUTS - For CLI and Documentation
    // ==========================================
    new cdk.CfnOutput(this, 'StackName', {
      value: this.stackName,
      description: 'CloudFormation Stack Name',
    });

    new cdk.CfnOutput(this, 'Region', {
      value: this.region,
      description: 'AWS Region',
    });

    new cdk.CfnOutput(this, 'DashboardURL', {
      value: `https://console.aws.amazon.com/cloudwatch/home?region=${this.region}#dashboards:name=OrderFulfillment-Dashboard`,
      description: 'CloudWatch Dashboard URL',
    });

    // Output all key resource names for CLI tool
    new cdk.CfnOutput(this, 'AllResourceNames', {
      value: JSON.stringify({
        dynamodbTable: dynamodbConstruct.table.tableName,
        sqsQueue: sqsConstruct.orderQueue.queueUrl,
        snsTopic: snsConstruct.notificationTopic.topicArn,
        redisEndpoint: redisConstruct.cacheEndpoint,
        paymentLambda: lambdaConstruct.paymentProcessor.functionName,
        shippingLambda: lambdaConstruct.shippingProcessor.functionName,
        notificationLambda: lambdaConstruct.notificationProcessor.functionName,
        ecsCluster: ecsConstruct.cluster.clusterName,
        ecsService: ecsConstruct.service.serviceName,
        apiUrl: apiConstruct.api.url,
        apiOrdersFunction: apiConstruct.ordersFunction.functionName,
        apiMetricsFunction: apiConstruct.metricsFunction.functionName,
        apiSubmitOrderFunction: apiConstruct.submitOrderFunction.functionName,
      }),
      description: 'All resource names (JSON)',
    });
  }
}
