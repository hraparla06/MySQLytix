#!/bin/bash

# MySQL Aurora Monitoring Dashboard - EC2 Deployment Script
# This script sets up the application on an Amazon Linux 2 EC2 instance

set -e

echo "🚀 Starting MySQL Aurora Monitoring Dashboard deployment..."

# Update system packages
echo "📦 Updating system packages..."
sudo yum update -y

# Install Node.js 18.x
echo "📦 Installing Node.js 18.x..."
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs

# Install PM2 for process management
echo "📦 Installing PM2..."
sudo npm install -g pm2

# Install Git if not present
echo "📦 Installing Git..."
sudo yum install -y git

# Create application directory
echo "📁 Creating application directory..."
sudo mkdir -p /opt/aurora-monitoring
sudo chown ec2-user:ec2-user /opt/aurora-monitoring
cd /opt/aurora-monitoring

# Clone or copy application files (assuming files are already on the instance)
echo "📁 Setting up application files..."

# Install dependencies
echo "📦 Installing application dependencies..."
npm install

# Create production environment file
echo "⚙️ Creating production environment configuration..."
cat > .env.production << EOF
# MySQL Aurora Monitoring Dashboard - Production Configuration

# AWS Configuration (IAM Role-based - no credentials needed)
AWS_REGION=us-east-2

# RDS Configuration
RDS_INSTANCE_IDENTIFIER=rds-sandbox-000000-hariapp

# MySQL/Aurora Database Configuration
DB_HOST=rds-sandbox-000000-hariapp.cluster-chzicvln3lbc.us-east-2.rds.amazonaws.com
DB_PORT=3306
DB_USER=root
DB_PASSWORD=root123
DB_NAME=dbraparla

# Application Configuration
NODE_ENV=production
LOG_LEVEL=info
PORT=3000

# Rate Limiting Configuration
RATE_LIMIT_WINDOW_MS=300000
RATE_LIMIT_MAX_REQUESTS=200

# S3 Configuration
S3_BUCKET_NAME=sandbox-000000-appraparla-hraparla-aws-insights
S3_REGION=us-east-2

# Performance Insights Configuration
PERFORMANCE_INSIGHTS_ENABLED=true
PERFORMANCE_INSIGHTS_RETENTION_PERIOD=7
EOF

# Build the application
echo "🔨 Building the application..."
npm run build

# Create PM2 ecosystem file
echo "⚙️ Creating PM2 configuration..."
cat > ecosystem.config.js << EOF
module.exports = {
  apps: [{
    name: 'aurora-monitoring',
    script: 'npm',
    args: 'start',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    env_file: '.env.production',
    error_file: '/var/log/aurora-monitoring/error.log',
    out_file: '/var/log/aurora-monitoring/out.log',
    log_file: '/var/log/aurora-monitoring/combined.log',
    time: true
  }]
};
EOF

# Create log directory
echo "📝 Creating log directory..."
sudo mkdir -p /var/log/aurora-monitoring
sudo chown ec2-user:ec2-user /var/log/aurora-monitoring

# Install and configure nginx as reverse proxy
echo "🌐 Installing and configuring Nginx..."
sudo yum install -y nginx

# Create nginx configuration
sudo tee /etc/nginx/conf.d/aurora-monitoring.conf > /dev/null << EOF
server {
    listen 80;
    server_name _;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 86400;
    }

    # Health check endpoint
    location /health {
        access_log off;
        proxy_pass http://localhost:3000/api/health;
        proxy_set_header Host \$host;
    }
}
EOF

# Remove default nginx config
sudo rm -f /etc/nginx/conf.d/default.conf

# Start and enable nginx
echo "🌐 Starting Nginx..."
sudo systemctl start nginx
sudo systemctl enable nginx

# Start the application with PM2
echo "🚀 Starting the application with PM2..."
pm2 start ecosystem.config.js
pm2 save
pm2 startup

echo ""
echo "✅ Deployment completed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Ensure this EC2 instance has the IAM role attached with CloudWatch permissions"
echo "2. Verify the Aurora cluster is accessible from this VPC"
echo "3. Update security groups to allow access on port 80 (or 443 if using HTTPS)"
echo "4. Access the dashboard at: http://YOUR-EC2-PUBLIC-IP"
echo ""
echo "📊 Application Status:"
pm2 status
echo ""
echo "📝 View logs with: pm2 logs aurora-monitoring"
echo "🔄 Restart with: pm2 restart aurora-monitoring"
echo ""
