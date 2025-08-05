#!/bin/bash

# MySQL Aurora Monitoring Dashboard - Create Deployment Package
# This script creates a deployment package for EC2

echo "📦 Creating deployment package..."

# Create deployment directory
mkdir -p dist/aurora-monitoring

# Copy application files (excluding development files)
rsync -av \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '.next' \
  --exclude 'dist' \
  --exclude '.env.local' \
  --exclude '*.log' \
  ./ dist/aurora-monitoring/

# Create deployment archive
cd dist
tar -czf aurora-monitoring-deployment.tar.gz aurora-monitoring/

echo "✅ Deployment package created: dist/aurora-monitoring-deployment.tar.gz"
echo ""
echo "📋 To deploy to EC2:"
echo "1. Upload this package to your EC2 instance"
echo "2. Extract: tar -xzf aurora-monitoring-deployment.tar.gz"
echo "3. Run: cd aurora-monitoring && chmod +x deployment/deploy-ec2.sh && ./deployment/deploy-ec2.sh"
