#!/bin/bash

echo "🧪 Running tests..."

# Test backend
echo "Testing backend..."
cd backend
npm test || echo "⚠️  Backend tests failed"
cd ..

# Test frontend build
echo ""
echo "Testing frontend build..."
cd frontend
npm install > /dev/null 2>&1
npm run build || echo "⚠️  Frontend build failed"
cd ..

# Test Docker
echo ""
echo "Testing Docker build..."
docker build -t voice-changer:test . > /dev/null 2>&1 && echo "✅ Docker build successful" || echo "⚠️  Docker build failed"

echo ""
echo "✅ Tests complete"
