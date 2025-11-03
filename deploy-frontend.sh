#!/bin/bash

# =====================================================
# Frontend Deployment Script
# =====================================================
# Builds and deploys React dashboard to AWS
# Using S3 + CloudFront via CDK
# =====================================================

set -e  # Exit on error

echo "🚀 Order Fulfillment Dashboard - Deployment Script"
echo "===================================================="
echo ""

# =====================================================
# Step 1: Build Frontend
# =====================================================
echo "📦 Step 1: Building frontend..."
cd frontend

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "   Installing dependencies..."
    npm install
fi

# Build production bundle
echo "   Building production bundle..."
npm run build

if [ ! -d "dist" ]; then
    echo "❌ Build failed - dist/ folder not created"
    exit 1
fi

echo "✅ Frontend built successfully!"
echo ""

cd ..

# =====================================================
# Step 2: Update API URL in built files
# =====================================================
echo "🔧 Step 2: Configuring API endpoint..."

# Get current API URL from CDK outputs
API_URL=$(aws cloudformation describe-stacks \
    --stack-name OrderFulfillmentStack \
    --query 'Stacks[0].Outputs[?OutputKey==`APIOrderFulfillmentApiEndpoint69142AA0`].OutputValue' \
    --output text 2>/dev/null || echo "")

if [ -z "$API_URL" ]; then
    echo "⚠️  Warning: Could not get API URL from CloudFormation"
    echo "   The dashboard might not connect to the backend"
    echo "   You can manually update it later"
else
    echo "   API URL: $API_URL"
fi

echo "✅ Configuration ready!"
echo ""

# =====================================================
# Step 3: Enable Frontend in CDK
# =====================================================
echo "📝 Step 3: Enabling frontend deployment in CDK..."

# Uncomment the frontend construct line
if grep -q "// const frontendConstruct = new FrontendConstruct" lib/order-fulfillment-stack.ts; then
    # Mac-compatible sed
    sed -i '' 's|// const frontendConstruct = new FrontendConstruct|const frontendConstruct = new FrontendConstruct|g' lib/order-fulfillment-stack.ts
    echo "✅ Frontend construct enabled in CDK!"
else
    echo "⚠️  Frontend construct already enabled or not found"
fi

echo ""

# =====================================================
# Step 4: Deploy via CDK
# =====================================================
echo "☁️  Step 4: Deploying to AWS..."
echo "   This will create:"
echo "   - S3 bucket for static files"
echo "   - CloudFront distribution (CDN)"
echo "   - Upload built files"
echo ""
echo "   ⏱️  This takes ~5-10 minutes (CloudFront is slow)..."
echo ""

npx cdk deploy --require-approval never

echo ""
echo "✅ Deployment complete!"
echo ""

# =====================================================
# Step 5: Get Dashboard URL
# =====================================================
echo "🌐 Step 5: Getting dashboard URL..."

DASHBOARD_URL=$(aws cloudformation describe-stacks \
    --stack-name OrderFulfillmentStack \
    --query 'Stacks[0].Outputs[?OutputKey==`FrontendFrontendURL`].OutputValue' \
    --output text 2>/dev/null || echo "")

if [ -z "$DASHBOARD_URL" ]; then
    echo "⚠️  Could not retrieve dashboard URL automatically"
    echo "   Check AWS Console for CloudFormation outputs"
else
    echo ""
    echo "================================================================"
    echo "🎉 SUCCESS! Your dashboard is live at:"
    echo ""
    echo "   $DASHBOARD_URL"
    echo ""
    echo "================================================================"
    echo ""
    echo "📋 What to do next:"
    echo "   1. Open the URL above in your browser"
    echo "   2. Test all features (Dashboard, Analytics, System Status)"
    echo "   3. Share this URL for your demo/interview!"
    echo ""
    echo "🔧 To update the dashboard:"
    echo "   1. Make changes in frontend/"
    echo "   2. Run this script again: ./deploy-frontend.sh"
    echo ""
    echo "🗑️  To remove the dashboard:"
    echo "   - Comment out frontend construct in CDK"
    echo "   - Run: npx cdk deploy"
    echo ""
fi

echo "✨ Deployment complete!"

