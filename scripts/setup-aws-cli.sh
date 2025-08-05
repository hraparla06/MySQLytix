#!/bin/bash

echo "🔧 AWS CLI Configuration for MySQL Aurora Monitoring Dashboard"
echo ""

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo "❌ AWS CLI is not installed"
    echo "Please install AWS CLI from: https://aws.amazon.com/cli/"
    exit 1
fi

echo "✅ AWS CLI is installed: $(aws --version)"
echo ""

echo "📋 Required AWS Permissions for your user:"
echo "- cloudwatch:GetMetricStatistics"
echo "- rds:DescribeDBInstances" 
echo "- rds:DescribeDBClusters"
echo ""

# Configure AWS CLI
echo "🔑 Configuring AWS CLI..."
echo "You'll need your AWS Access Key ID and Secret Access Key"
echo ""

aws configure

echo ""
echo "✅ Testing AWS CLI configuration..."

# Test the configuration
if aws sts get-caller-identity > /dev/null 2>&1; then
    echo "✅ AWS CLI configured successfully!"
    aws sts get-caller-identity
    
    echo ""
    echo "🧪 Testing CloudWatch access..."
    if aws cloudwatch list-metrics --namespace AWS/RDS --max-items 1 > /dev/null 2>&1; then
        echo "✅ CloudWatch access verified!"
    else
        echo "⚠️  CloudWatch access test failed. Check your permissions."
    fi
else
    echo "❌ AWS CLI test failed. Please check your credentials."
fi

echo ""
echo "🚀 You can now run 'npm run dev' to start the application!"
