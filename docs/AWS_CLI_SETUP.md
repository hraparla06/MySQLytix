# AWS CLI Authentication Setup

This application uses AWS CLI profiles for local development and IAM roles for production deployment. This approach is secure because:

- ✅ No hardcoded credentials in your project files
- ✅ Credentials are stored securely in `~/.aws/credentials`
- ✅ Easy transition from local development to production
- ✅ Follows AWS security best practices

## Local Development Setup

### 1. Install AWS CLI (if not already installed)

**Windows:**
```powershell
winget install Amazon.AWSCLI
# or download from https://aws.amazon.com/cli/
```

**macOS:**
```bash
brew install awscli
# or download from https://aws.amazon.com/cli/
```

**Linux:**
```bash
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install
```

### 2. Configure AWS CLI

Run the setup script:
```powershell
.\scripts\setup-aws-cli.ps1
```

Or configure manually:
```bash
aws configure
```

Enter your AWS credentials:
- **AWS Access Key ID**: `AKIA...` (from IAM User)
- **AWS Secret Access Key**: Your secret key
- **Default region**: `us-east-2`
- **Default output format**: `json`

### 3. Test the Configuration

```bash
# Test AWS CLI access
aws sts get-caller-identity

# Test CloudWatch access
aws cloudwatch list-metrics --namespace AWS/RDS --max-items 1
```

### 4. Required AWS Permissions

Your AWS user needs these permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cloudwatch:GetMetricStatistics",
        "rds:DescribeDBInstances",
        "rds:DescribeDBClusters"
      ],
      "Resource": "*"
    }
  ]
}
```

## Environment Configuration

Your `.env.local` should look like this:

```bash
# AWS Configuration (using AWS CLI profile - NO HARDCODED CREDENTIALS)
AWS_REGION=us-east-2
AWS_PROFILE=default
# AWS_ACCESS_KEY_ID=   # NOT NEEDED - using AWS CLI profile
# AWS_SECRET_ACCESS_KEY=   # NOT NEEDED - using AWS CLI profile

# RDS Configuration
RDS_INSTANCE_IDENTIFIER=your-aurora-cluster-id

# Database Configuration
DB_HOST=your-aurora-endpoint
DB_PORT=3306
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_NAME=your_database
```

## Production Deployment

For production on EC2:

1. **Create an IAM Role** with the permissions above
2. **Attach the role** to your EC2 instance
3. **Deploy the application** - it will automatically use the IAM role
4. **Remove** `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from production environment

## Troubleshooting

### "Unable to locate credentials"
- Run `aws configure` to set up your credentials
- Check that `~/.aws/credentials` exists and has your profile

### "Access Denied" errors
- Verify your AWS user has the required permissions
- Check that your region matches your RDS instance region

### "Profile not found"
- Check your `AWS_PROFILE` setting in `.env.local`
- Run `aws configure list-profiles` to see available profiles

### Database connection timeouts
- Ensure your Aurora cluster allows connections from your IP
- Check security groups and VPC settings
- Consider using a VPN or bastion host for private clusters

## Security Best Practices

- ✅ **Use AWS CLI profiles** instead of hardcoded credentials
- ✅ **Rotate your access keys** regularly
- ✅ **Use IAM roles** for production deployments
- ✅ **Apply least privilege** permissions
- ✅ **Never commit** credentials to version control
- ✅ **Use separate AWS accounts** for different environments
