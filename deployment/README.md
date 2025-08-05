# MySQL Aurora Monitoring Dashboard - Production Deployment Guide

## 🚀 EC2 Production Deployment

This guide will help you deploy the MySQL Aurora Monitoring Dashboard on EC2 with IAM role-based authentication for secure, production-ready monitoring.

## 📋 Prerequisites

1. **AWS Account** with permissions to create IAM roles and EC2 instances
2. **EC2 Instance** in the same VPC as your Aurora cluster
3. **Aurora Cluster** accessible from the EC2 instance
4. **Security Groups** configured for database and web access

## 🔧 Step-by-Step Deployment

### 1. Create IAM Role and Policies

First, create the IAM role that will be attached to your EC2 instance:

```bash
# Make the script executable
chmod +x deployment/create-iam-role.sh

# Run the IAM role creation script
./deployment/create-iam-role.sh
```

### 2. Launch EC2 Instance

Launch an EC2 instance with these specifications:

- **AMI**: Amazon Linux 2
- **Instance Type**: t3.medium (or larger for production)
- **VPC**: Same VPC as your Aurora cluster
- **Subnet**: Private subnet with NAT Gateway access (recommended)
- **Security Group**: 
  - Inbound: Port 80 (HTTP), Port 22 (SSH)
  - Outbound: All traffic
- **IAM Role**: Attach `AuroraMonitoringInstanceProfile`

### 3. Configure Security Groups

**Aurora Security Group:**
- Add inbound rule: MySQL/Aurora (3306) from EC2 security group

**EC2 Security Group:**
- Inbound: HTTP (80) from 0.0.0.0/0 or specific IP ranges
- Inbound: SSH (22) from your IP for management
- Outbound: All traffic

### 4. Deploy Application

Connect to your EC2 instance and deploy:

```bash
# SSH into your EC2 instance
ssh -i your-key.pem ec2-user@your-ec2-ip

# Copy application files to the instance (multiple options):

# Option A: Clone from Git repository
git clone https://github.com/your-repo/mysql-monitoring-dashboard.git
cd mysql-monitoring-dashboard

# Option B: Upload files using SCP
# scp -i your-key.pem -r . ec2-user@your-ec2-ip:~/mysql-monitoring-dashboard

# Option C: Use CodeDeploy or other deployment tools

# Make deployment script executable
chmod +x deployment/deploy-ec2.sh

# Run deployment script
./deployment/deploy-ec2.sh
```

### 5. Verify Deployment

After deployment, verify everything is working:

```bash
# Check application status
pm2 status

# Check application logs
pm2 logs aurora-monitoring

# Check nginx status
sudo systemctl status nginx

# Test the health endpoint
curl http://localhost/api/health

# Test CloudWatch metrics
curl http://localhost/api/metrics/cloudwatch
```

## 🌐 Access Your Dashboard

Once deployed, access your dashboard at:
- **HTTP**: `http://YOUR-EC2-PUBLIC-IP`
- **Internal**: `http://YOUR-EC2-PRIVATE-IP` (from within VPC)

## 🔒 Security Considerations

### Production Security Checklist:

- [ ] Use HTTPS with SSL certificate (ALB + ACM recommended)
- [ ] Place EC2 in private subnet behind Application Load Balancer
- [ ] Restrict security group access to specific IP ranges
- [ ] Enable CloudTrail logging
- [ ] Set up CloudWatch alerts for application health
- [ ] Regular security updates with `sudo yum update`
- [ ] Consider using AWS Systems Manager for secure access

### SSL/HTTPS Setup:

For production, set up HTTPS using Application Load Balancer:

1. Create Application Load Balancer
2. Request SSL certificate via AWS Certificate Manager
3. Configure ALB to forward to EC2 on port 80
4. Update security groups accordingly

## 📊 Monitoring and Maintenance

### Application Monitoring:
```bash
# PM2 monitoring
pm2 monit

# View detailed logs
pm2 logs aurora-monitoring --lines 100

# Restart application
pm2 restart aurora-monitoring

# View system resources
htop
```

### Log Management:
```bash
# Application logs location
tail -f /var/log/aurora-monitoring/combined.log

# Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Database Connection Testing:
```bash
# Test database connectivity from EC2
mysql -h rds-sandbox-000000-hariapp.cluster-chzicvln3lbc.us-east-2.rds.amazonaws.com -u root -p -e "SHOW DATABASES;"
```

## 🔄 Updates and Maintenance

To update the application:

```bash
# Pull latest changes
git pull origin main

# Install any new dependencies
npm install

# Rebuild application
npm run build

# Restart with PM2
pm2 restart aurora-monitoring
```

## 🚨 Troubleshooting

### Common Issues:

1. **IAM Role Issues**:
   ```bash
   # Verify IAM role is attached
   curl http://169.254.169.254/latest/meta-data/iam/security-credentials/
   ```

2. **Database Connection Issues**:
   ```bash
   # Test database connectivity
   telnet rds-sandbox-000000-hariapp.cluster-chzicvln3lbc.us-east-2.rds.amazonaws.com 3306
   ```

3. **Application Not Starting**:
   ```bash
   # Check detailed logs
   pm2 logs aurora-monitoring --lines 50
   
   # Manual start for debugging
   cd /opt/aurora-monitoring
   npm start
   ```

4. **Nginx Issues**:
   ```bash
   # Check nginx configuration
   sudo nginx -t
   
   # Restart nginx
   sudo systemctl restart nginx
   ```

## 📈 Performance Optimization

For high-traffic environments:

1. **Scale horizontally**: Use Auto Scaling Groups with ALB
2. **Add caching**: Implement Redis for API response caching
3. **Database optimization**: Use read replicas for reporting queries
4. **CDN**: Use CloudFront for static assets

## 🔐 Environment Variables

Production environment variables are configured in `.env.production`:

- `AWS_REGION`: Your AWS region
- `RDS_INSTANCE_IDENTIFIER`: Your Aurora cluster identifier
- `DB_HOST`: Aurora cluster endpoint
- `DB_USER`, `DB_PASSWORD`: Database credentials
- `S3_BUCKET_NAME`: S3 bucket for exports

**Security Note**: No AWS access keys are needed in production as the application uses IAM role authentication.

## 📞 Support

For issues or questions:
1. Check application logs: `pm2 logs aurora-monitoring`
2. Review CloudWatch logs for AWS service issues
3. Verify security group and network connectivity
4. Ensure IAM role has required permissions
