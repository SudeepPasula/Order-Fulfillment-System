#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { OrderFulfillmentStack } from '../lib/order-fulfillment-stack';

const app = new cdk.App();

new OrderFulfillmentStack(app, 'OrderFulfillmentStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
  },
  description: 'Order Fulfillment Microservices System - Amazon Internship Demo',
  tags: {
    Project: 'OrderFulfillment',
    Environment: 'Demo',
    ManagedBy: 'CDK',
  },
});

app.synth();
