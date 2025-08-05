# Create IAM Role
aws iam create-role \
  --role-name AuroraMonitoringRole \
  --assume-role-policy-document '{
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": {
          "Service": "ec2.amazonaws.com"
        },
        "Action": "sts:AssumeRole"
      }
    ]
  }'

# Create and attach the IAM policy
aws iam put-role-policy \
  --role-name AuroraMonitoringRole \
  --policy-name AuroraMonitoringPolicy \
  --policy-document file://deployment/iam-role-policy.json

# Create instance profile
aws iam create-instance-profile \
  --instance-profile-name AuroraMonitoringInstanceProfile

# Add role to instance profile
aws iam add-role-to-instance-profile \
  --instance-profile-name AuroraMonitoringInstanceProfile \
  --role-name AuroraMonitoringRole

echo "✅ IAM Role and Instance Profile created successfully!"
echo "📋 Attach 'AuroraMonitoringInstanceProfile' to your EC2 instance"
