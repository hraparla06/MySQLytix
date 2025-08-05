#!/bin/bash
# Transfer script for moving mysql-monitoring-dashboard to company repository

# Configuration
COMPANY_REPO_URL="<REPLACE_WITH_ACTUAL_URL>"  # Company will provide this
SOURCE_REPO="https://github.com/HRaparla_rockfoc/mysql-monitoring-dashboard.git"
TARGET_PATH="061151686086/us-east-2/sandbox/intern-projects/mysql-monitoring-dashboard"

echo "🚀 MySQL Monitoring Dashboard - Company Repository Transfer"
echo "==========================================================="

# Step 1: Clone or navigate to company repository
if [ ! -d "dataoperation-aws-sandbox-iac" ]; then
    echo "📥 Cloning company repository..."
    git clone $COMPANY_REPO_URL dataoperation-aws-sandbox-iac
else
    echo "📁 Using existing company repository..."
    cd dataoperation-aws-sandbox-iac
    git pull origin main
    cd ..
fi

# Step 2: Create target directory structure
echo "📂 Creating directory structure..."
mkdir -p "dataoperation-aws-sandbox-iac/$TARGET_PATH"

# Step 3: Clone source project
echo "📥 Cloning source project..."
git clone $SOURCE_REPO temp-mysql-dashboard

# Step 4: Copy project files (excluding .git)
echo "📋 Copying project files..."
rsync -av --exclude='.git' temp-mysql-dashboard/ "dataoperation-aws-sandbox-iac/$TARGET_PATH/"

# Step 5: Cleanup temporary clone
rm -rf temp-mysql-dashboard

# Step 6: Commit to company repository
echo "💾 Committing to company repository..."
cd dataoperation-aws-sandbox-iac
git add "$TARGET_PATH/"
git commit -m "Add MySQL monitoring dashboard - intern project handover

Features:
- MySQL Query Monitoring Dashboard
- AWS SageMaker AI Integration (Qwen2.5-Coder)
- Next.js + TypeScript Application
- Real-time Query Optimization
- CloudWatch Metrics Integration
- Production-ready codebase

Source: https://github.com/HRaparla_rockfoc/mysql-monitoring-dashboard
Intern: Hari Vallabh Raparla"

git push origin main

echo "✅ Transfer completed successfully!"
echo "📍 Project location: $TARGET_PATH"
echo "🔗 Source repository maintained at: $SOURCE_REPO"
