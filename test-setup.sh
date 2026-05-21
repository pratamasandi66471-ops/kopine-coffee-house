#!/bin/bash
# Quick test script for Coffee Shop API

echo "🔍 Testing Coffee Shop Application..."
echo ""

# Test 1: Check environment file
echo "✓ Checking .env file..."
if [ -f ".env" ]; then
  echo "  ✅ .env exists"
else
  echo "  ❌ .env missing!"
fi
echo ""

# Test 2: Check error pages exist
echo "✓ Checking error pages..."
if [ -f "views/pages/customer/404.ejs" ]; then
  echo "  ✅ 404.ejs exists"
else
  echo "  ❌ 404.ejs missing!"
fi

if [ -f "views/pages/customer/error.ejs" ]; then
  echo "  ✅ error.ejs exists"
else
  echo "  ❌ error.ejs missing!"
fi
echo ""

# Test 3: Check async handler exists
echo "✓ Checking async handler utility..."
if [ -f "backend/utils/asyncHandler.js" ]; then
  echo "  ✅ asyncHandler.js exists"
else
  echo "  ❌ asyncHandler.js missing!"
fi
echo ""

# Test 4: List node_modules to verify dependencies
echo "✓ Checking dependencies..."
if [ -d "node_modules" ]; then
  echo "  ✅ node_modules installed"
  echo "  📦 Total packages: $(ls -1 node_modules | wc -l)"
else
  echo "  ⚠️  node_modules not installed (run: npm install)"
fi
echo ""

echo "🚀 Ready to start! Run: npm run dev"
