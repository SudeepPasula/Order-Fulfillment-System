import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import { config } from '../config';

export interface LambdaConstructProps {
  vpc: ec2.IVpc;
  securityGroup: ec2.SecurityGroup;
  orderQueue: sqs.Queue;
  notificationTopic: sns.Topic;
  ordersTable: dynamodb.Table;
  redisEndpoint: string;
  redisPort: number;
}

/**
 * Lambda construct for all three processor functions
 * 
 * Functions:
 * 1. Payment Processor: Validates payments, writes to cache
 * 2. Shipping Processor: Assigns shipping, publishes to SNS
 * 3. Notification Processor: Logs completion, saves to DynamoDB
 */
export class LambdaConstruct extends Construct {
  public readonly paymentProcessor: lambda.Function;
  public readonly shippingProcessor: lambda.Function;
  public readonly notificationProcessor: lambda.Function;

  constructor(scope: Construct, id: string, props: LambdaConstructProps) {
    super(scope, id);

    // Common Lambda environment variables
    const commonEnvironment = {
      DYNAMODB_TABLE_NAME: props.ordersTable.tableName,
      REDIS_ENDPOINT: props.redisEndpoint,
      REDIS_PORT: props.redisPort.toString(),
      POWERTOOLS_SERVICE_NAME: 'OrderFulfillment',
      LOG_LEVEL: 'INFO',
    };

    // ==========================================
    // 1. PAYMENT PROCESSOR LAMBDA
    // ==========================================
    this.paymentProcessor = new lambda.Function(this, 'PaymentProcessor', {
      functionName: 'OrderFulfillment-PaymentProcessor',
      runtime: lambda.Runtime.PYTHON_3_11,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/payment-processor'),
      timeout: cdk.Duration.seconds(config.lambda.timeout),
      memorySize: config.lambda.memorySize,
      
      // VPC configuration to access Redis
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [props.securityGroup],
      
      // Environment variables
      environment: {
        ...commonEnvironment,
        SHIPPING_LAMBDA_NAME: '', // Will be set after shipping processor is created
      },
      
      // CloudWatch Logs retention
      logRetention: logs.RetentionDays.ONE_WEEK,
      
      // Tracing for X-Ray (production best practice)
      tracing: lambda.Tracing.ACTIVE,
      
      // Reserved concurrent executions (optional - for production)
      // reservedConcurrentExecutions: 10,
    });

    // Add SQS trigger to payment processor
    this.paymentProcessor.addEventSource(
      new lambdaEventSources.SqsEventSource(props.orderQueue, {
        batchSize: 10, // Process up to 10 messages at once
        maxBatchingWindow: cdk.Duration.seconds(5), // Wait up to 5 seconds to fill batch
        reportBatchItemFailures: true, // Enable partial batch failure handling
      })
    );

    // Grant permissions
    props.orderQueue.grantConsumeMessages(this.paymentProcessor);
    props.ordersTable.grantReadWriteData(this.paymentProcessor);

    // ==========================================
    // 2. SHIPPING PROCESSOR LAMBDA
    // ==========================================
    this.shippingProcessor = new lambda.Function(this, 'ShippingProcessor', {
      functionName: 'OrderFulfillment-ShippingProcessor',
      runtime: lambda.Runtime.PYTHON_3_11,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/shipping-processor'),
      timeout: cdk.Duration.seconds(config.lambda.timeout),
      memorySize: config.lambda.memorySize,
      
      // VPC configuration to access Redis
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [props.securityGroup],
      
      // Environment variables
      environment: {
        ...commonEnvironment,
        SNS_TOPIC_ARN: props.notificationTopic.topicArn,
      },
      
      // CloudWatch Logs retention
      logRetention: logs.RetentionDays.ONE_WEEK,
      
      // Tracing for X-Ray
      tracing: lambda.Tracing.ACTIVE,
    });

    // Grant permissions
    props.ordersTable.grantReadWriteData(this.shippingProcessor);
    props.notificationTopic.grantPublish(this.shippingProcessor);
    
    // Grant payment processor permission to invoke shipping processor
    this.shippingProcessor.grantInvoke(this.paymentProcessor);
    
    // Update payment processor environment with shipping lambda name
    this.paymentProcessor.addEnvironment(
      'SHIPPING_LAMBDA_NAME',
      this.shippingProcessor.functionName
    );

    // ==========================================
    // 3. NOTIFICATION PROCESSOR LAMBDA
    // ==========================================
    this.notificationProcessor = new lambda.Function(this, 'NotificationProcessor', {
      functionName: 'OrderFulfillment-NotificationProcessor',
      runtime: lambda.Runtime.PYTHON_3_11,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('lambda/notification-processor'),
      timeout: cdk.Duration.seconds(config.lambda.timeout),
      memorySize: config.lambda.memorySize,
      
      // VPC configuration to access Redis
      vpc: props.vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
      securityGroups: [props.securityGroup],
      
      // Environment variables
      environment: commonEnvironment,
      
      // CloudWatch Logs retention
      logRetention: logs.RetentionDays.ONE_WEEK,
      
      // Tracing for X-Ray
      tracing: lambda.Tracing.ACTIVE,
    });

    // Add SNS subscription to notification processor
    props.notificationTopic.addSubscription(
      new cdk.aws_sns_subscriptions.LambdaSubscription(this.notificationProcessor)
    );

    // Grant permissions
    props.ordersTable.grantWriteData(this.notificationProcessor);

    // ==========================================
    // CLOUDWATCH ALARMS
    // ==========================================
    this.createLambdaAlarms(this.paymentProcessor, 'Payment');
    this.createLambdaAlarms(this.shippingProcessor, 'Shipping');
    this.createLambdaAlarms(this.notificationProcessor, 'Notification');

    // ==========================================
    // OUTPUTS
    // ==========================================
    new cdk.CfnOutput(this, 'PaymentProcessorArn', {
      value: this.paymentProcessor.functionArn,
      description: 'Payment Processor Lambda ARN',
    });

    new cdk.CfnOutput(this, 'ShippingProcessorArn', {
      value: this.shippingProcessor.functionArn,
      description: 'Shipping Processor Lambda ARN',
    });

    new cdk.CfnOutput(this, 'NotificationProcessorArn', {
      value: this.notificationProcessor.functionArn,
      description: 'Notification Processor Lambda ARN',
    });
  }

  /**
   * Create CloudWatch alarms for Lambda function monitoring
   */
  private createLambdaAlarms(fn: lambda.Function, name: string): void {
    // Error rate alarm
    fn.metricErrors({
      period: cdk.Duration.minutes(5),
      statistic: 'Sum',
    }).createAlarm(this, `${name}ErrorsAlarm`, {
      evaluationPeriods: 1,
      threshold: 5,
      alarmDescription: `Alert when ${name} processor has errors`,
      alarmName: `OrderFulfillment-${name}-Errors`,
    });

    // Duration alarm (approaching timeout)
    fn.metricDuration({
      period: cdk.Duration.minutes(5),
      statistic: 'Maximum',
    }).createAlarm(this, `${name}DurationAlarm`, {
      evaluationPeriods: 1,
      threshold: config.lambda.timeout * 1000 * 0.8, // 80% of timeout
      alarmDescription: `Alert when ${name} processor duration is high`,
      alarmName: `OrderFulfillment-${name}-Duration`,
    });

    // Throttle alarm
    fn.metricThrottles({
      period: cdk.Duration.minutes(5),
      statistic: 'Sum',
    }).createAlarm(this, `${name}ThrottlesAlarm`, {
      evaluationPeriods: 1,
      threshold: 1,
      alarmDescription: `Alert when ${name} processor is throttled`,
      alarmName: `OrderFulfillment-${name}-Throttles`,
    });
  }
}
