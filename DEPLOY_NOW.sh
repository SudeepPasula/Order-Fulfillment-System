#!/bin/bash

# Order Fulfillment System - Quick Deployment Script
# Run this in your terminal (not Cursor) where AWS credentials work

set -e  # Exit on error

echo "🚀 Order Fulfillment System - Deployment Script"
echo "================================================"
echo ""

# Change to project directory
cd "$(dirname "$0")"
PROJECT_DIR=$(pwd)
echo "📂 Project directory: $PROJECT_DIR"
echo ""

# Silence Node.js version warning
export JSII_SILENCE_WARNING_UNTESTED_NODE_VERSION=1

# Step 1: Verify AWS credentials
echo "Step 1: Verifying AWS credentials..."
aws sts get-caller-identity
if [ $? -ne 0 ]; then
    echo "❌ AWS credentials not configured. Run: aws configure"
    exit 1
fi
echo "✅ AWS credentials verified"
echo ""

# Step 2: Bootstrap CDK (if needed)
echo "Step 2: Bootstrapping CDK..."
echo "This creates S3 buckets and IAM roles needed for CDK (one-time setup)"
npx cdk bootstrap
echo "✅ CDK bootstrap complete"
echo ""

# Step 3: Synthesize CloudFormation template
echo "Step 3: Synthesizing CloudFormation template..."
npx cdk synth > /dev/null
echo "✅ Template synthesized successfully"
echo ""

# Step 4: Show what will be deployed
echo "Step 4: Reviewing changes..."
echo ""
npx cdk diff || true
echo ""

# Step 5: Confirm deployment
echo "=========================================="
echo "Ready to deploy!"
echo "=========================================="
echo ""
echo "This will create:"
echo "  - VPC with 2 AZs (public/private subnets)"
echo "  - DynamoDB table"
echo "  - SQS queues (main + DLQ)"
echo "  - SNS topic"
echo "  - Redis cache (ElastiCache)"
echo "  - 3 Lambda functions"
echo "  - ECS cluster + service"
echo "  - CloudWatch dashboard + alarms"
echo ""
echo "⏰ Estimated time: 10-15 minutes"
echo "💰 Estimated cost: $2-5/day"
echo ""

read -p "Deploy now? (y/n) " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Deployment cancelled"
    exit 0
fi

# Step 6: Deploy!
echo ""
echo "Step 6: Deploying infrastructure..."
echo "☕ Grab coffee - this takes 10-15 minutes..."
echo ""
npx cdk deploy --require-approval never

# Check if deployment succeeded
if [ $? -eq 0 ]; then
    echo ""
    echo "=========================================="
    echo "🎉 DEPLOYMENT SUCCESSFUL!"
    echo "=========================================="
    echo ""
    echo "Next steps:"
    echo "  1. Run: ./verify-deployment.sh"
    echo "  2. Check CloudWatch dashboard"
    echo "  3. Monitor Lambda logs"
    echo ""
else
    echo ""
    echo "❌ Deployment failed. Check error messages above."
    exit 1
fi

