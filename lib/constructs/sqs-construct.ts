import * as cdk from 'aws-cdk-lib';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';
import { config } from '../config';

export interface SQSConstructProps {
  queueName: string;
  visibilityTimeout: cdk.Duration;
  retentionPeriod: cdk.Duration;
  maxReceiveCount: number;
}

/**
 * SQS construct with Dead Letter Queue (DLQ) for fault tolerance
 * 
 * Architecture:
 * - Main Queue: Receives orders from ECS generator
 * - DLQ: Receives failed messages after maxReceiveCount retries
 * - Enables message replay and debugging of failures
 */
export class SQSConstruct extends Construct {
  public readonly orderQueue: sqs.Queue;
  public readonly deadLetterQueue: sqs.Queue;

  constructor(scope: Construct, id: string, props: SQSConstructProps) {
    super(scope, id);

    // Create Dead Letter Queue first
    this.deadLetterQueue = new sqs.Queue(this, 'OrderDLQ', {
      queueName: `${props.queueName}-DLQ`,
      retentionPeriod: cdk.Duration.days(14), // Max retention for investigation
      encryption: sqs.QueueEncryption.SQS_MANAGED, // Encryption at rest
    });

    // Create main order queue with DLQ configuration
    this.orderQueue = new sqs.Queue(this, 'OrderQueue', {
      queueName: props.queueName,
      visibilityTimeout: props.visibilityTimeout,
      retentionPeriod: props.retentionPeriod,
      encryption: sqs.QueueEncryption.SQS_MANAGED, // Encryption at rest
      
      // Dead Letter Queue configuration for fault tolerance
      deadLetterQueue: {
        queue: this.deadLetterQueue,
        maxReceiveCount: props.maxReceiveCount, // Retry 3 times before DLQ
      },

      // Delivery delay for rate limiting (optional)
      deliveryDelay: cdk.Duration.seconds(0),

      // Receive message wait time for long polling (cost optimization)
      receiveMessageWaitTime: cdk.Duration.seconds(20),
    });

    // CloudWatch Alarms for monitoring
    const dlqAlarm = this.deadLetterQueue.metricApproximateNumberOfMessagesVisible({
      period: cdk.Duration.minutes(5),
      statistic: 'Sum',
    }).createAlarm(this, 'DLQAlarm', {
      evaluationPeriods: 1,
      threshold: 1,
      alarmDescription: 'Alert when messages land in DLQ',
      alarmName: `${props.queueName}-DLQ-Alarm`,
      treatMissingData: cdk.aws_cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // Output queue URLs
    new cdk.CfnOutput(this, 'OrderQueueUrl', {
      value: this.orderQueue.queueUrl,
      description: 'Order Queue URL',
      exportName: 'OrderQueueUrl',
    });

    new cdk.CfnOutput(this, 'OrderQueueArn', {
      value: this.orderQueue.queueArn,
      description: 'Order Queue ARN',
      exportName: 'OrderQueueArn',
    });

    new cdk.CfnOutput(this, 'DLQUrl', {
      value: this.deadLetterQueue.queueUrl,
      description: 'Dead Letter Queue URL',
      exportName: 'DLQUrl',
    });
  }
}
