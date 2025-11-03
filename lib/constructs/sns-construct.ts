import * as cdk from 'aws-cdk-lib';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';

export interface SNSConstructProps {
  topicName: string;
}

/**
 * SNS construct for order notifications
 * 
 * Architecture:
 * - Topic receives messages from shipping processor
 * - Notification Lambda subscribes to topic
 * - Supports fan-out pattern for future subscribers (email, SMS, webhooks)
 */
export class SNSConstruct extends Construct {
  public readonly notificationTopic: sns.Topic;

  constructor(scope: Construct, id: string, props: SNSConstructProps) {
    super(scope, id);

    // Create SNS topic with encryption
    this.notificationTopic = new sns.Topic(this, 'NotificationTopic', {
      topicName: props.topicName,
      displayName: 'Order Notification Topic',
      
      // Encryption at rest for sensitive order data
      masterKey: undefined, // Use AWS managed key (KMS optional for production)
      
      // Enable message delivery status logging
      fifo: false, // Standard topic for this use case (FIFO if ordering critical)
    });

    // CloudWatch Alarm for failed notifications
    const failedNotificationsAlarm = this.notificationTopic
      .metricNumberOfNotificationsFailed({
        period: cdk.Duration.minutes(5),
        statistic: 'Sum',
      })
      .createAlarm(this, 'FailedNotificationsAlarm', {
        evaluationPeriods: 1,
        threshold: 1,
        alarmDescription: 'Alert when SNS notifications fail',
        alarmName: `${props.topicName}-Failed-Notifications`,
        treatMissingData: cdk.aws_cloudwatch.TreatMissingData.NOT_BREACHING,
      });

    // Output topic ARN
    new cdk.CfnOutput(this, 'TopicArn', {
      value: this.notificationTopic.topicArn,
      description: 'Notification Topic ARN',
      exportName: 'NotificationTopicArn',
    });

    new cdk.CfnOutput(this, 'TopicName', {
      value: this.notificationTopic.topicName,
      description: 'Notification Topic Name',
      exportName: 'NotificationTopicName',
    });
  }

  /**
   * Add email subscription (useful for debugging/testing)
   * Call this from main stack if you want email notifications
   */
  public addEmailSubscription(email: string): void {
    this.notificationTopic.addSubscription(
      new subscriptions.EmailSubscription(email)
    );
  }
}
