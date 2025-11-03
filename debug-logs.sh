#!/bin/bash

# Debug Logs Script - Diagnose why logs aren't showing
# Run this to systematically check each component

set -e

echo "=================================="
echo "🔍 LOG DEBUGGING DIAGNOSTICS"
echo "=================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Check if stack exists
echo "📦 Step 1: Checking CloudFormation Stack..."
if aws cloudformation describe-stacks --stack-name OrderFulfillmentStack --query 'Stacks[0].StackStatus' --output text 2>/dev/null; then
    echo -e "${GREEN}✅ Stack exists${NC}"
    STACK_STATUS=$(aws cloudformation describe-stacks --stack-name OrderFulfillmentStack --query 'Stacks[0].StackStatus' --output text)
    echo "   Status: $STACK_STATUS"
else
    echo -e "${RED}❌ Stack not deployed yet${NC}"
    echo "   Run: npm install && npx cdk deploy"
    exit 1
fi
echo ""

# Step 2: Check ECS cluster
echo "🐳 Step 2: Checking ECS Cluster..."
CLUSTER_NAME=$(aws cloudformation describe-stacks \
  --stack-name OrderFulfillmentStack \
  --query 'Stacks[0].Outputs[?OutputKey==`ECSClusterName`].OutputValue' \
  --output text 2>/dev/null || echo "")

if [ -z "$CLUSTER_NAME" ]; then
    echo -e "${YELLOW}⚠️  Cannot find cluster name from stack outputs${NC}"
    CLUSTER_NAME="OrderFulfillment-Cluster"
    echo "   Using default: $CLUSTER_NAME"
fi

if aws ecs describe-clusters --clusters $CLUSTER_NAME --query 'clusters[0].status' --output text 2>/dev/null | grep -q "ACTIVE"; then
    echo -e "${GREEN}✅ Cluster is ACTIVE${NC}"
else
    echo -e "${RED}❌ Cluster not active or doesn't exist${NC}"
    exit 1
fi
echo ""

# Step 3: Check ECS service
echo "🚀 Step 3: Checking ECS Service..."
SERVICE_NAME=$(aws cloudformation describe-stacks \
  --stack-name OrderFulfillmentStack \
  --query 'Stacks[0].Outputs[?OutputKey==`ECSServiceName`].OutputValue' \
  --output text 2>/dev/null || echo "")

if [ -z "$SERVICE_NAME" ]; then
    echo -e "${YELLOW}⚠️  Cannot find service name from stack outputs${NC}"
    SERVICE_NAME="OrderGenerator-Service"
    echo "   Using default: $SERVICE_NAME"
fi

SERVICE_INFO=$(aws ecs describe-services \
  --cluster $CLUSTER_NAME \
  --services $SERVICE_NAME \
  --query 'services[0].[status, runningCount, desiredCount, deployments[0].rolloutState]' \
  --output text 2>/dev/null || echo "")

if [ -n "$SERVICE_INFO" ]; then
    echo -e "${GREEN}✅ Service exists${NC}"
    echo "   $SERVICE_INFO"
    
    RUNNING_COUNT=$(echo "$SERVICE_INFO" | awk '{print $2}')
    DESIRED_COUNT=$(echo "$SERVICE_INFO" | awk '{print $3}')
    
    if [ "$RUNNING_COUNT" -eq "$DESIRED_COUNT" ] && [ "$RUNNING_COUNT" -gt 0 ]; then
        echo -e "${GREEN}   ✅ Service is healthy (Running: $RUNNING_COUNT, Desired: $DESIRED_COUNT)${NC}"
    else
        echo -e "${YELLOW}   ⚠️  Service may be starting (Running: $RUNNING_COUNT, Desired: $DESIRED_COUNT)${NC}"
    fi
else
    echo -e "${RED}❌ Service not found${NC}"
    exit 1
fi
echo ""

# Step 4: Check ECS tasks
echo "📋 Step 4: Checking ECS Tasks..."
TASK_ARNS=$(aws ecs list-tasks --cluster $CLUSTER_NAME --service-name $SERVICE_NAME --query 'taskArns' --output text)

if [ -z "$TASK_ARNS" ]; then
    echo -e "${RED}❌ No tasks running!${NC}"
    echo ""
    echo "Checking recent stopped tasks for errors..."
    STOPPED_TASKS=$(aws ecs list-tasks --cluster $CLUSTER_NAME --desired-status STOPPED --query 'taskArns[0:3]' --output text)
    
    if [ -n "$STOPPED_TASKS" ]; then
        for TASK_ARN in $STOPPED_TASKS; do
            echo ""
            echo "Task: $(basename $TASK_ARN)"
            aws ecs describe-tasks --cluster $CLUSTER_NAME --tasks $TASK_ARN \
                --query 'tasks[0].[lastStatus, stoppedReason, containers[0].reason]' \
                --output table
        done
    fi
    exit 1
else
    echo -e "${GREEN}✅ Found running tasks${NC}"
    
    for TASK_ARN in $TASK_ARNS; do
        echo ""
        echo "   Task: $(basename $TASK_ARN)"
        aws ecs describe-tasks --cluster $CLUSTER_NAME --tasks $TASK_ARN \
            --query 'tasks[0].[lastStatus, healthStatus, containers[0].name, containers[0].lastStatus]' \
            --output table
    done
fi
echo ""

# Step 5: Check CloudWatch Log Groups
echo "📝 Step 5: Checking CloudWatch Log Groups..."

LOG_GROUPS=(
    "/ecs/order-generator"
    "/aws/lambda/OrderFulfillment-PaymentProcessor"
    "/aws/lambda/OrderFulfillment-ShippingProcessor"
    "/aws/lambda/OrderFulfillment-NotificationProcessor"
)

for LOG_GROUP in "${LOG_GROUPS[@]}"; do
    if aws logs describe-log-groups --log-group-name-prefix "$LOG_GROUP" --query 'logGroups[0].logGroupName' --output text 2>/dev/null | grep -q "$LOG_GROUP"; then
        echo -e "${GREEN}✅ $LOG_GROUP exists${NC}"
        
        # Check for recent log streams
        STREAM_COUNT=$(aws logs describe-log-streams --log-group-name "$LOG_GROUP" --order-by LastEventTime --descending --max-items 5 --query 'length(logStreams)' --output text 2>/dev/null || echo "0")
        
        if [ "$STREAM_COUNT" -gt 0 ]; then
            echo -e "   ${GREEN}Found $STREAM_COUNT recent log streams${NC}"
            
            # Show most recent log stream
            LATEST_STREAM=$(aws logs describe-log-streams --log-group-name "$LOG_GROUP" --order-by LastEventTime --descending --max-items 1 --query 'logStreams[0].logStreamName' --output text 2>/dev/null)
            
            if [ -n "$LATEST_STREAM" ]; then
                echo "   Latest stream: $LATEST_STREAM"
                LAST_EVENT=$(aws logs describe-log-streams --log-group-name "$LOG_GROUP" --log-stream-name-prefix "$LATEST_STREAM" --query 'logStreams[0].lastEventTime' --output text 2>/dev/null)
                
                if [ -n "$LAST_EVENT" ] && [ "$LAST_EVENT" != "None" ]; then
                    LAST_EVENT_DATE=$(date -r $((LAST_EVENT / 1000)) 2>/dev/null || echo "unknown")
                    echo "   Last log: $LAST_EVENT_DATE"
                fi
            fi
        else
            echo -e "   ${YELLOW}⚠️  No log streams yet${NC}"
        fi
    else
        echo -e "${YELLOW}⚠️  $LOG_GROUP not found${NC}"
    fi
    echo ""
done

# Step 6: Check IAM permissions
echo "🔐 Step 6: Checking IAM Permissions..."
TASK_ROLE_ARN=$(aws ecs describe-task-definition \
    --task-definition OrderGenerator \
    --query 'taskDefinition.taskRoleArn' \
    --output text 2>/dev/null || echo "")

if [ -n "$TASK_ROLE_ARN" ]; then
    ROLE_NAME=$(echo $TASK_ROLE_ARN | awk -F'/' '{print $NF}')
    echo -e "${GREEN}✅ Task role found: $ROLE_NAME${NC}"
    
    echo "   Checking SQS permissions..."
    aws iam list-role-policies --role-name $ROLE_NAME --output table 2>/dev/null || echo "   No inline policies"
    aws iam list-attached-role-policies --role-name $ROLE_NAME --output table 2>/dev/null || echo "   No attached policies"
else
    echo -e "${YELLOW}⚠️  Could not find task role${NC}"
fi
echo ""

# Step 7: Test log retrieval
echo "📖 Step 7: Attempting to retrieve recent logs..."
echo ""

echo "=== ECS Logs (last 50 lines) ==="
aws logs tail /ecs/order-generator --since 10m --format short 2>/dev/null || echo -e "${YELLOW}No logs available yet${NC}"

echo ""
echo "=== Payment Processor Logs (last 20 lines) ==="
aws logs tail /aws/lambda/OrderFulfillment-PaymentProcessor --since 10m --format short 2>/dev/null | head -20 || echo -e "${YELLOW}No logs available yet${NC}"

echo ""
echo "=================================="
echo "🎯 DIAGNOSIS COMPLETE"
echo "=================================="
echo ""

# Provide recommendations
echo "📋 RECOMMENDATIONS:"
echo ""

if [ "$RUNNING_COUNT" -eq 0 ]; then
    echo -e "${RED}1. No ECS tasks running - check stopped tasks above for errors${NC}"
    echo "   Common issues:"
    echo "   - Docker image build failure"
    echo "   - Missing environment variables"
    echo "   - Container crashes on startup"
    echo ""
fi

if [ "$STREAM_COUNT" -eq 0 ]; then
    echo -e "${YELLOW}2. No log streams created yet - logs may not be reaching CloudWatch${NC}"
    echo "   Possible causes:"
    echo "   - Container not outputting to stdout/stderr"
    echo "   - IAM permissions missing for CloudWatch Logs"
    echo "   - Container crashing before logs flush"
    echo ""
    echo "   Try adding explicit stdout flush in app.py:"
    echo "   import sys"
    echo "   sys.stdout.flush()"
fi

echo ""
echo "🔧 QUICK FIXES:"
echo ""
echo "1. View live logs:"
echo "   aws logs tail /ecs/order-generator --follow"
echo ""
echo "2. Restart ECS service:"
echo "   aws ecs update-service --cluster $CLUSTER_NAME --service $SERVICE_NAME --force-new-deployment"
echo ""
echo "3. Check SQS queue for messages:"
echo "   aws sqs get-queue-attributes --queue-url \$(aws cloudformation describe-stacks --stack-name OrderFulfillmentStack --query 'Stacks[0].Outputs[?OutputKey==\`SQSQueueUrl\`].OutputValue' --output text) --attribute-names ApproximateNumberOfMessages"
echo ""
echo "4. View CloudWatch dashboard:"
echo "   aws cloudformation describe-stacks --stack-name OrderFulfillmentStack --query 'Stacks[0].Outputs[?OutputKey==\`DashboardURL\`].OutputValue' --output text"
echo ""

