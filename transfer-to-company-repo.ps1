# PowerShell script for Windows
# Transfer script for moving mysql-monitoring-dashboard to company repository

param(
    [Parameter(Mandatory=$true)]
    [string]$CompanyRepoUrl
)

# Configuration
$SOURCE_REPO = "https://github.com/HRaparla_rockfoc/mysql-monitoring-dashboard.git"
$TARGET_PATH = "061151686086/us-east-2/sandbox/intern-projects/mysql-monitoring-dashboard"

Write-Host "🚀 MySQL Monitoring Dashboard - Company Repository Transfer" -ForegroundColor Green
Write-Host "===========================================================" -ForegroundColor Green

# Step 1: Clone or navigate to company repository
if (!(Test-Path "dataoperation-aws-sandbox-iac")) {
    Write-Host "📥 Cloning company repository..." -ForegroundColor Yellow
    git clone $CompanyRepoUrl dataoperation-aws-sandbox-iac
} else {
    Write-Host "📁 Using existing company repository..." -ForegroundColor Yellow
    Set-Location dataoperation-aws-sandbox-iac
    git pull origin main
    Set-Location ..
}

# Step 2: Create target directory structure
Write-Host "📂 Creating directory structure..." -ForegroundColor Yellow
$targetDir = "dataoperation-aws-sandbox-iac/$TARGET_PATH"
New-Item -ItemType Directory -Path $targetDir -Force

# Step 3: Clone source project
Write-Host "📥 Cloning source project..." -ForegroundColor Yellow
git clone $SOURCE_REPO temp-mysql-dashboard

# Step 4: Copy project files (excluding .git)
Write-Host "📋 Copying project files..." -ForegroundColor Yellow
Get-ChildItem "temp-mysql-dashboard" -Recurse | Where-Object {$_.FullName -notlike "*\.git\*"} | Copy-Item -Destination {$_.FullName.Replace("temp-mysql-dashboard", $targetDir)} -Force -Recurse

# Step 5: Cleanup temporary clone
Remove-Item -Path "temp-mysql-dashboard" -Recurse -Force

# Step 6: Commit to company repository
Write-Host "💾 Committing to company repository..." -ForegroundColor Yellow
Set-Location dataoperation-aws-sandbox-iac
git add "$TARGET_PATH/"
git commit -m @"
Add MySQL monitoring dashboard - intern project handover

Features:
- MySQL Query Monitoring Dashboard
- AWS SageMaker AI Integration (Qwen2.5-Coder)
- Next.js + TypeScript Application
- Real-time Query Optimization
- CloudWatch Metrics Integration
- Production-ready codebase

Source: https://github.com/HRaparla_rockfoc/mysql-monitoring-dashboard
Intern: Hari Vallabh Raparla
"@

git push origin main

Write-Host "✅ Transfer completed successfully!" -ForegroundColor Green
Write-Host "📍 Project location: $TARGET_PATH" -ForegroundColor Cyan
Write-Host "🔗 Source repository maintained at: $SOURCE_REPO" -ForegroundColor Cyan
