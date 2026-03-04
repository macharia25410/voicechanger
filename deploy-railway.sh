#!/bin/bash

set -e

echo "🚀 Deploying to Railway..."

# Check if railway CLI is installed
if ! command -v railway &> /dev/null; then
    echo "❌ Railway CLI not installed"
    echo "Install from: https://railway.app/book/cli"
    exit 1
fi

# Login to Railway
echo "🔐 Logging in to Railway..."
railway login

# Initialize project
echo "📦 Initializing Railway project..."
railway init

# Set environment variables
echo "⚙️  Setting environment variables..."
railway variable set NODE_ENV production
railway variable set PORT 3000

# Deploy
echo "📤 Deploying..."
railway up

# Get deployment URL
echo ""
echo "✅ Deployment complete!"
echo "View your app: railway dashboard"
echo "API URL will be available after deployment"
