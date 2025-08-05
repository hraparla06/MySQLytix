# AWS CLI Setup Script for MySQL Aurora Monitoring Dashboard
# This script helps set up AWS CLI for local development

Write-Host "🔧 Setting up AWS CLI for MySQL Aurora Monitoring Dashboard" -ForegroundColor Green
Write-Host ""

# Check if AWS CLI is installed
try {
    $awsVersion = aws --version 2>$null
    Write-Host "✅ AWS CLI is installed: $awsVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ AWS CLI is not installed or not in PATH" -ForegroundColor Red
    Write-Host "Please install AWS CLI from: https://aws.amazon.com/cli/" -ForegroundColor Yellow
    Write-Host "Or run: winget install Amazon.AWSCLI" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "📋 Required AWS Permissions for your user/role:" -ForegroundColor Cyan
Write-Host "- cloudwatch:GetMetricStatistics" -ForegroundColor White
Write-Host "- rds:DescribeDBInstances" -ForegroundColor White
Write-Host "- rds:DescribeDBClusters" -ForegroundColor White
Write-Host ""

# Prompt for AWS credentials
Write-Host "🔑 Setting up AWS CLI profile..." -ForegroundColor Yellow
Write-Host "You'll need your AWS Access Key ID and Secret Access Key" -ForegroundColor White
Write-Host ""

$setupChoice = Read-Host "Do you want to configure AWS CLI now? (y/n)"

if ($setupChoice -eq 'y' -or $setupChoice -eq 'Y') {
    Write-Host "Running 'aws configure'..." -ForegroundColor Green
    aws configure
    
    Write-Host ""
    Write-Host "✅ Testing AWS CLI configuration..." -ForegroundColor Green
    
    try {
        $identity = aws sts get-caller-identity --output json | ConvertFrom-Json
        Write-Host "✅ AWS CLI configured successfully!" -ForegroundColor Green
        Write-Host "Account ID: $($identity.Account)" -ForegroundColor White
        Write-Host "User ARN: $($identity.Arn)" -ForegroundColor White
        Write-Host "User ID: $($identity.UserId)" -ForegroundColor White
        
        Write-Host ""
        Write-Host "🧪 Testing CloudWatch access..." -ForegroundColor Green
        
        # Test CloudWatch access
        aws cloudwatch list-metrics --namespace AWS/RDS --max-items 1 --output json | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ CloudWatch access verified!" -ForegroundColor Green
        } else {
            Write-Host "⚠️  CloudWatch access test failed. Check your permissions." -ForegroundColor Yellow
        }
        
    } catch {
        Write-Host "❌ AWS CLI test failed. Please check your credentials." -ForegroundColor Red
    }
} else {
    Write-Host "⏭️  Skipping AWS CLI configuration." -ForegroundColor Yellow
    Write-Host "Run 'aws configure' manually when ready." -ForegroundColor White
}

Write-Host ""
Write-Host "📁 Your environment is configured to use:" -ForegroundColor Cyan
Write-Host "- Profile: default (or set AWS_PROFILE in .env.local)" -ForegroundColor White
Write-Host "- Region: us-east-2 (configured in .env.local)" -ForegroundColor White
Write-Host ""
Write-Host "🚀 You can now run 'npm run dev' to start the application!" -ForegroundColor Green
