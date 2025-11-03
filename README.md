# 🏪 AWS Microservices Order Fulfillment System

A production-ready, event-driven order fulfillment platform built with AWS serverless technologies and modern web frameworks.

**🌐 Live Demo:** [https://d2gqbmfhwpl8dl.cloudfront.net](https://d2gqbmfhwpl8dl.cloudfront.net)

---

## 📋 Overview

This project demonstrates a complete microservices architecture for order processing, featuring:
- **Event-driven pipeline** with decoupled services
- **Real-time monitoring dashboard** with analytics
- **Infrastructure as Code** using AWS CDK
- **Production-ready patterns** (fault tolerance, caching, observability)

Built as a demonstration of AWS best practices and full-stack development skills.

---

## 🏗️ Architecture

```
┌──────────────┐     ┌─────┐     ┌─────────┐     ┌──────────┐     ┌─────┐     ┌──────────┐     ┌──────────┐
│ ECS Fargate  │────▶│ SQS │────▶│ Payment │────▶│ Shipping │────▶│ SNS │────▶│  Notify  │────▶│ DynamoDB │
│  Generator   │     │Queue│     │ Lambda  │     │  Lambda  │     │Topic│     │  Lambda  │     │          │
└──────────────┘     └─────┘     └────┬────┘     └──────────┘     └─────┘     └──────────┘     └──────────┘
                                       │
                                       ▼
                                  ┌─────────┐
                                  │  Redis  │
                                  │ Cache   │
                                  └─────────┘

                     ┌──────────────┐     ┌────────────┐     ┌──────────┐
                     │     React    │────▶│    API     │────▶│ DynamoDB │
                     │   Dashboard  │     │  Gateway   │     │          │
                     └──────────────┘     └────────────┘     └──────────┘
```

### **Data Flow:**
1. **ECS Container** generates realistic orders every 5-10 seconds
2. **SQS Queue** buffers orders for reliable processing
3. **Payment Lambda** validates payment and caches in Redis
4. **Shipping Lambda** assigns carrier and shipping method
5. **SNS Topic** publishes shipping notifications (pub/sub pattern)
6. **Notification Lambda** saves completed orders to DynamoDB
7. **React Dashboard** displays real-time analytics and system status

---

## ✨ Features

### **Backend Microservices:**
- ✅ **Event-driven architecture** - Decoupled services via SQS/SNS
- ✅ **Fault tolerance** - Dead Letter Queues for failed messages
- ✅ **Caching layer** - Redis (ElastiCache) for sub-millisecond reads
- ✅ **Async processing** - Lambda async invocations for non-blocking flow
- ✅ **Error handling** - Automatic retries with exponential backoff
- ✅ **Distributed tracing** - AWS X-Ray integration
- ✅ **Structured logging** - CloudWatch with Lambda Powertools

### **Frontend Dashboard:**
- ✅ **Real-time monitoring** - Live order updates (3-second polling)
- ✅ **Analytics dashboard** - 5 interactive charts with historical trends
- ✅ **System status** - Health monitoring for all AWS services
- ✅ **Activity feed** - Live stream of order events
- ✅ **Search & filters** - Find orders by ID, customer, or status
- ✅ **Manual order submission** - Test orders via UI
- ✅ **Responsive design** - Works on desktop, tablet, and mobile

### **Infrastructure:**
- ✅ **Infrastructure as Code** - AWS CDK (TypeScript)
- ✅ **Modular constructs** - Reusable, composable components
- ✅ **VPC isolation** - Private subnets for Lambda and Redis
- ✅ **CloudWatch dashboards** - Pre-built monitoring views
- ✅ **CloudWatch alarms** - Alerts for errors and performance
- ✅ **Auto-scaling** - ECS and Lambda scale automatically

---

## 🛠️ Tech Stack

### **Backend:**
- **AWS Lambda** (Python 3.11) - Serverless compute
- **AWS ECS Fargate** - Containerized order generator
- **Amazon DynamoDB** - NoSQL database with GSIs
- **Amazon ElastiCache (Redis)** - In-memory caching
- **Amazon SQS** - Message queue
- **Amazon SNS** - Pub/sub messaging
- **AWS Lambda Powertools** - Logging, tracing, metrics

### **Frontend:**
- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **React Query** - Data fetching and caching
- **Recharts** - Interactive charts
- **Lucide React** - Icons

### **Infrastructure:**
- **AWS CDK** - Infrastructure as Code (TypeScript)
- **Amazon S3** - Static website hosting
- **Amazon CloudFront** - CDN for global delivery
- **Amazon API Gateway** - REST API
- **AWS CloudWatch** - Logging and monitoring
- **AWS X-Ray** - Distributed tracing

---

## 📊 Key Metrics

- **~28,000+ orders** processed in demo
- **~8 orders/minute** sustained generation rate
- **~7 seconds** average order completion time
- **100% success rate** across all Lambda functions
- **<200ms** Lambda execution times
- **3-second** real-time dashboard updates

---

## 🚀 Deployment

### **Prerequisites:**
- AWS Account with CLI configured
- Node.js 20+ and npm
- Docker (for ECS deployment)
- AWS CDK CLI (`npm install -g aws-cdk`)

### **Deploy Backend:**
```bash
# Install dependencies
npm install

# Bootstrap CDK (first time only)
cdk bootstrap

# Deploy infrastructure
cdk deploy
```

### **Deploy Frontend:**
```bash
# Run deployment script
./deploy-frontend.sh

# Or manually:
cd frontend
npm install
npm run build
cd ..
cdk deploy
```

### **Deployment Time:**
- **Backend**: ~8-10 minutes (VPC, NAT Gateway, ElastiCache)
- **Frontend**: ~5-7 minutes (CloudFront provisioning)
- **Total**: ~15 minutes first deployment

---

## 📈 AWS Services Used

| Service | Purpose | Benefit |
|---------|---------|---------|
| **ECS Fargate** | Order generation | Serverless containers |
| **Lambda** | Event processing | Pay-per-use, auto-scaling |
| **DynamoDB** | Order storage | Single-digit ms latency |
| **ElastiCache** | Order caching | Sub-ms reads |
| **SQS** | Message queue | Decoupling, fault tolerance |
| **SNS** | Notifications | Fan-out pattern |
| **API Gateway** | REST API | Managed API layer |
| **S3 + CloudFront** | Frontend hosting | Global CDN, HTTPS |
| **CloudWatch** | Monitoring | Centralized observability |
| **X-Ray** | Tracing | Distributed system insights |

---

## 🎯 Design Patterns

### **Event-Driven Architecture**
Loose coupling between services via message queues and topics

### **Cache-Aside Pattern**
Redis for hot data (orders being processed), DynamoDB for cold storage

### **Dead Letter Queue (DLQ)**
Failed messages captured for replay and debugging

### **Fan-Out Pattern**
SNS topic allows multiple subscribers for notifications

### **Async Invocation**
Non-blocking Lambda invocations for better throughput

### **Infrastructure as Code**
Reproducible deployments via CDK, version-controlled infrastructure

---

## 🔍 Monitoring & Observability

### **CloudWatch Dashboard:**
- Lambda invocations, errors, duration
- SQS queue depth and age
- DynamoDB read/write capacity
- ECS CPU and memory utilization

### **Structured Logging:**
```python
# Lambda Powertools integration
from aws_lambda_powertools import Logger, Tracer, Metrics

logger = Logger()
tracer = Tracer()
metrics = Metrics()
```

### **Real-Time Dashboard:**
- System metrics (orders/min, success rate)
- Order pipeline visualization
- Service health status
- Historical analytics

---

## 🧪 Testing

### **Backend Verification:**
```bash
# Test order submission
curl -X POST https://YOUR-API-ID.execute-api.us-east-1.amazonaws.com/prod/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerEmail": "test@example.com",
    "customerName": "Test User",
    "items": [{"productId": "TEST-001", "name": "Test Product", "price": 99.99, "quantity": 1}],
    "totalAmount": 99.99
  }'

# Check order status
curl https://YOUR-API-ID.execute-api.us-east-1.amazonaws.com/prod/orders?limit=10

# View metrics
curl https://YOUR-API-ID.execute-api.us-east-1.amazonaws.com/prod/metrics
```

### **Frontend:**
Open the live dashboard and test:
- Real-time order updates
- Analytics charts
- System status monitoring
- Manual order submission

---

## 📝 Project Structure

```
order-fulfillment-system/
├── lib/
│   ├── constructs/          # Reusable CDK constructs
│   │   ├── api-construct.ts
│   │   ├── dynamodb-construct.ts
│   │   ├── ecs-construct.ts
│   │   ├── frontend-construct.ts
│   │   ├── lambda-construct.ts
│   │   ├── redis-construct.ts
│   │   ├── sns-construct.ts
│   │   ├── sqs-construct.ts
│   │   └── vpc-construct.ts
│   ├── config.ts            # Configuration
│   └── order-fulfillment-stack.ts
├── lambda/                  # Lambda functions
│   ├── payment-processor/
│   ├── shipping-processor/
│   ├── notification-processor/
│   ├── api-orders/
│   ├── api-metrics/
│   └── api-submit-order/
├── frontend/                # React dashboard
│   ├── src/
│   │   ├── components/
│   │   ├── services/
│   │   ├── types/
│   │   └── lib/
│   └── dist/               # Production build
├── docker/                  # ECS order generator
│   └── order-generator/
├── cdk.json
├── package.json
└── README.md
```

---

## 💰 Cost Estimate

**Monthly cost for demo workload (~200K orders):**
- **Lambda**: $5-10 (generous free tier)
- **DynamoDB**: $2-5 (on-demand pricing)
- **ElastiCache (t4g.micro)**: $11
- **NAT Gateway**: $32 (biggest cost)
- **S3 + CloudFront**: $1-2
- **Other services**: $2-5
- **Total**: ~$53-65/month

**Cost optimization options:**
- Remove NAT Gateway (use VPC endpoints): -$32/month
- Use DynamoDB provisioned capacity: -$1-2/month
- Smaller Redis instance: -$5/month

---

## 🎓 Learning Outcomes

This project demonstrates proficiency in:
- ✅ Event-driven microservices architecture
- ✅ AWS serverless technologies (Lambda, DynamoDB, SQS, SNS)
- ✅ Infrastructure as Code with AWS CDK
- ✅ Containerization and orchestration (ECS, Docker)
- ✅ Caching strategies (Redis)
- ✅ Full-stack development (React + TypeScript)
- ✅ Real-time data visualization
- ✅ Production-ready patterns (fault tolerance, observability, security)
- ✅ DevOps practices (CI/CD-ready, modular architecture)

---

## 🔮 Future Enhancements

Potential improvements for production scale:
- [ ] Step Functions for complex order workflows
- [ ] EventBridge for event routing
- [ ] Cognito for user authentication
- [ ] AppSync for GraphQL API and real-time subscriptions
- [ ] DynamoDB Streams for real-time processing
- [ ] Multi-region deployment for global reach
- [ ] CI/CD pipeline with GitHub Actions
- [ ] Automated testing (unit, integration, E2E)
- [ ] Cost allocation tags and budget alerts
- [ ] Custom domain with Route 53

---

## 📄 License

This project is open source and available under the MIT License.

---

## 👤 Author

**Sudeep Pasula**

Built as a demonstration of AWS cloud architecture and full-stack development skills.

---

## 🙏 Acknowledgments

- AWS Well-Architected Framework for design principles
- AWS Lambda Powertools for observability patterns
- AWS CDK for Infrastructure as Code best practices

---

**⭐ If you find this project helpful, please consider giving it a star!**
