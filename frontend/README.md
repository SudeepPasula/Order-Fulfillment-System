# Order Fulfillment Dashboard

React + TypeScript dashboard for monitoring the Order Fulfillment microservices system.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

The dashboard will be available at `http://localhost:5173`

## 🎯 Features

- **Real-time Order Feed** - Auto-updates every 3 seconds
- **System Metrics** - Total orders, success rate, processing rate
- **Pipeline Visualization** - See orders flow through each stage
- **Manual Order Submission** - Submit test orders through the UI
- **Order Details** - Click any order to view full details
- **Responsive Design** - Works on desktop and mobile

## 🏗️ Architecture

### Tech Stack
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **React Query** - Data fetching with polling
- **Axios** - HTTP client
- **Lucide React** - Icons

### Data Flow
```
Dashboard (React)
    ↓ (HTTP polling every 3-5s)
API Gateway
    ↓
Lambda Functions
    ↓
DynamoDB / CloudWatch
```

## 📁 Project Structure

```
frontend/
├── src/
│   ├── components/          # React components
│   │   ├── Dashboard.tsx    # Main dashboard (orchestrates everything)
│   │   ├── SystemMetrics.tsx   # Metric cards
│   │   ├── OrderPipeline.tsx   # Visual pipeline
│   │   ├── OrdersList.tsx      # Orders table
│   │   ├── ManualOrderForm.tsx # Submit orders
│   │   ├── OrderDetailsModal.tsx # Order details popup
│   │   └── StatusBadge.tsx     # Status indicator
│   ├── services/
│   │   └── api.ts           # API client
│   ├── types/
│   │   └── order.ts         # TypeScript types
│   ├── App.tsx              # Root component
│   ├── main.tsx             # Entry point
│   └── index.css            # Global styles
├── public/                  # Static assets
├── .env.local               # API configuration
├── package.json             # Dependencies
├── tsconfig.json            # TypeScript config
├── tailwind.config.js       # Tailwind config
└── vite.config.ts           # Vite config
```

## 🔧 Configuration

### API URL

The API URL is configured in `.env.local`:

```env
VITE_API_URL=https://YOUR-API-ID.execute-api.us-east-1.amazonaws.com/prod
```

### Polling Intervals

Adjust in `Dashboard.tsx`:
```typescript
refetchInterval: 3000  // Orders polling (ms)
refetchInterval: 5000  // Metrics polling (ms)
```

## 📊 Components

### Dashboard
Main component that orchestrates everything:
- Fetches orders every 3 seconds
- Fetches metrics every 5 seconds
- Handles manual order submission
- Manages modal state

### SystemMetrics
Displays 4 key metrics in cards:
- Total Orders
- Success Rate
- Orders per Minute
- Currently Processing

### OrderPipeline
Visual representation of the processing pipeline:
- ECS Generator → SQS → Payment → Shipping → Notify → DynamoDB
- Shows current count at each stage

### OrdersList
Table of recent orders with:
- Order ID, customer, amount, status, time
- Click to view details
- Responsive design

### ManualOrderForm
Form to submit manual orders:
- Customer info
- Dynamic item list
- Real-time total calculation
- Form validation

### OrderDetailsModal
Full order information modal:
- Customer details
- All items
- Payment info
- Shipping details
- Processing timeline

## 🎨 Styling

Uses Tailwind CSS with custom configuration:
- Responsive breakpoints
- Custom colors
- Hover effects
- Loading states

## 🔒 API Integration

### Endpoints Used

**GET /orders**
```typescript
ordersApi.getOrders(limit?: number, status?: string)
```

**GET /metrics**
```typescript
ordersApi.getMetrics()
```

**POST /orders**
```typescript
ordersApi.submitOrder(order: OrderSubmission)
```

### Error Handling

All API calls include:
- Automatic retry (1 attempt)
- Error logging
- User-friendly error messages
- Loading states

## 🧪 Testing Locally

1. **Start the backend API** (must be deployed first)
2. **Update `.env.local`** with your API URL
3. **Install dependencies**: `npm install`
4. **Start dev server**: `npm run dev`
5. **Open browser**: `http://localhost:5173`

You should see:
- Live orders updating
- Real-time metrics
- Working manual order submission

## 🚀 Deployment Options

### Option 1: AWS Amplify (Easiest)
```bash
npm run build
# Upload dist/ folder to Amplify Console
```

### Option 2: S3 + CloudFront
```bash
npm run build
aws s3 sync dist/ s3://your-bucket-name
```

### Option 3: Vercel/Netlify
```bash
# Connect GitHub repo
# Set build command: npm run build
# Set publish directory: dist
```

## 🎓 Interview Talking Points

### What I Built:
✅ **Real-time Dashboard** - Live updates with React Query polling  
✅ **Type-Safe** - Full TypeScript coverage  
✅ **API Integration** - RESTful API with error handling  
✅ **Component Architecture** - Modular, reusable components  
✅ **State Management** - React Query for server state  
✅ **UX Best Practices** - Loading states, error handling, responsive design  

### Why These Choices:

**React Query over Redux**
- Built for async data fetching
- Automatic caching and polling
- Less boilerplate

**Polling vs WebSockets**
- Simpler to implement
- Works with API Gateway REST
- Good enough for dashboard use case (5s latency acceptable)

**Tailwind CSS**
- Utility-first approach
- Fast development
- Consistent design system

### Production Improvements:

1. **WebSockets** - Replace polling with real-time updates
2. **Virtualization** - For large order lists (react-window)
3. **Pagination** - Don't fetch all orders at once
4. **Caching Strategy** - More sophisticated cache invalidation
5. **Error Boundaries** - React error boundaries for graceful failures
6. **Analytics** - Track user interactions
7. **Tests** - Unit tests with Vitest, E2E with Playwright

## 🆘 Troubleshooting

### API not connecting
- Check `.env.local` has correct API URL
- Verify API is deployed: `./test-api.sh <API_URL>`
- Check CORS is enabled on API Gateway

### Orders not updating
- Check browser console for errors
- Verify API returns data: `curl https://YOUR-API/orders`
- Check React Query devtools (add `@tanstack/react-query-devtools`)

### Build errors
- Delete `node_modules` and `package-lock.json`
- Run `npm install` again
- Check Node version (requires 18+)

## 📝 Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_API_URL` | API Gateway endpoint | `https://xxx.execute-api.us-east-1.amazonaws.com/prod` |

## 🔗 Related Documentation

- [Backend API Documentation](../API_DEPLOYMENT_SUCCESS.md)
- [System Verification](../SYSTEM_VERIFICATION_RESULTS.md)
- [Deployment Guide](../FRONTEND_DEPLOYMENT_GUIDE.md)

---

**Built with ❤️ for AWS Interview**

