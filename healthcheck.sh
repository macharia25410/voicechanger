#!/bin/bash

# Run health check
echo "🏥 Health check on http://localhost:5000/health"
curl -s http://localhost:5000/health | jq . || echo "Health check endpoint not responding"

# Check API info
echo ""
echo "📡 API Info"
curl -s http://localhost:5000/api/info | jq . || echo "API info endpoint not responding"

# Check Redis
echo ""
echo "🔴 Redis connection"
redis-cli ping 2>/dev/null || echo "Redis not available at localhost:6379"
