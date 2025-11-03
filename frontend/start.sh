#!/bin/bash

# Simple startup script with progress indicators

echo "🚀 Starting Order Fulfillment Dashboard"
echo "========================================"
echo ""

cd "$(dirname "$0")"

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies (this may take 2-3 minutes)..."
    npm install
    echo ""
fi

echo "✅ Dependencies ready"
echo ""
echo "🔥 Starting Vite dev server..."
echo ""
echo "⏱️  This usually takes 15-30 seconds on first run"
echo ""
echo "📍 Dashboard will open at: http://localhost:5173"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

npm run dev

