export interface OrderFulfillmentConfig {
  // DynamoDB Configuration
  dynamodb: {
    tableName: string;
    readCapacity: number;
    writeCapacity: number;
  };

  // Redis Configuration
  redis: {
    nodeType: string;
    numCacheNodes: number;
    engineVersion: string;
  };

  // SQS Configuration
  sqs: {
    orderQueueName: string;
    visibilityTimeout: number;
    messageRetentionPeriod: number;
    maxReceiveCount: number; // For DLQ
  };

  // SNS Configuration
  sns: {
    notificationTopicName: string;
  };

  // Lambda Configuration
  lambda: {
    timeout: number;
    memorySize: number;
    runtime: string;
  };

  // ECS Configuration
  ecs: {
    cpu: number;
    memoryLimitMiB: number;
    desiredCount: number;
    orderGenerationIntervalSeconds: number;
  };
}

export const config: OrderFulfillmentConfig = {
  dynamodb: {
    tableName: 'OrderFulfillmentOrders',
    readCapacity: 5,
    writeCapacity: 5,
  },

  redis: {
    nodeType: 'cache.t3.micro', // Free tier eligible
    numCacheNodes: 1,
    engineVersion: '7.0',
  },

  sqs: {
    orderQueueName: 'OrderQueue',
    visibilityTimeout: 300, // 5 minutes
    messageRetentionPeriod: 1209600, // 14 days (max)
    maxReceiveCount: 3, // Retry 3 times before DLQ
  },

  sns: {
    notificationTopicName: 'OrderNotificationTopic',
  },

  lambda: {
    timeout: 30, // seconds
    memorySize: 512, // MB
    runtime: 'python3.11',
  },

  ecs: {
    cpu: 256, // 0.25 vCPU
    memoryLimitMiB: 512,
    desiredCount: 1,
    orderGenerationIntervalSeconds: 7, // Generate order every 5-10 seconds
  },
};
