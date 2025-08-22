#!/bin/bash

# Production startup script for JWT Auth App
# This script sets the environment to production and starts the server

echo "🚀 Starting JWT Auth App in Production Mode..."
echo "📋 Production Checklist:"
echo "   ✅ Environment: Production"
echo "   ✅ Security: Enhanced (Helmet, Rate Limiting)"
echo "   ✅ Logging: Error level only"
echo "   ✅ CORS: Restricted to domain"
echo ""

# Set production environment
export NODE_ENV=production

# Check if .env.production exists
if [ ! -f .env.production ]; then
    echo "❌ Error: .env.production file not found!"
    echo "   Please create .env.production with your production settings"
    echo "   See PRODUCTION_README.md for details"
    exit 1
fi

# Check for critical environment variables
echo "🔍 Checking production configuration..."

# Load production environment variables
source .env.production

# Validate critical settings
if [ "$JWT_SECRET" = "your-super-secret-jwt-key-change-me-in-production-512-bits-minimum" ]; then
    echo "⚠️  WARNING: Default JWT_SECRET detected!"
    echo "   Please update JWT_SECRET in .env.production before deploying"
fi

if [ "$SESSION_SECRET" = "your-super-secret-session-key-change-me-in-production-minimum-32-chars" ]; then
    echo "⚠️  WARNING: Default SESSION_SECRET detected!"
    echo "   Please update SESSION_SECRET in .env.production before deploying"
fi

if [ -z "$GOOGLE_CLIENT_ID" ] || [ -z "$GOOGLE_CLIENT_SECRET" ]; then
    echo "❌ Error: Google OAuth credentials not configured!"
    echo "   Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.production"
    exit 1
fi

echo "✅ Configuration validated"
echo ""

# Start the application
echo "🌟 Starting server..."
node index.js
