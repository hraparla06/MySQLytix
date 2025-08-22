# Database Configuration Setup

## Overview

MySQLytix supports multiple database environments through a configuration system. To protect sensitive credentials, the actual database configuration is stored locally and not committed to the repository.

## Setup Instructions

### 1. Create Local Configuration

Copy the example configuration and customize it with your actual database credentials:

```bash
# Create the local config directory
mkdir config/local

# Copy the example template
cp config/database-profiles.example.json config/local/database-profiles.json
```

### 2. Update Configuration

Edit `config/local/database-profiles.json` with your actual database details:

```json
{
  "profiles": [
    {
      "id": "sandbox",
      "name": "sandbox",
      "displayName": "Sandbox Environment",
      "environment": "sandbox",
      "connection": {
        "host": "localhost",
        "port": 9499,
        "database": "your-actual-database-name",
        "user": "your-actual-username", 
        "password": "your-actual-password"
      },
      "aws": {
        "region": "us-east-2",
        "profile": "your-aws-profile",
        "rdsIdentifier": "your-rds-instance-id"
      },
      "ssmTunnel": {
        "remoteHost": "your-rds-cluster.cluster-xxx.us-east-2.rds.amazonaws.com",
        "remotePort": 3306,
        "localPort": 9499,
        "awsProfile": "your-aws-profile",
        "scriptPath": "./scripts/ssm-connect.ps1"
      },
      "metadata": {
        "description": "Sandbox database for testing and development",
        "isActive": true,
        "connectionStatus": "unknown"
      }
    }
  ],
  "settings": {
    "defaultProfile": "sandbox",
    "sessionPersistence": true,
    "connectionTimeout": 30000
  }
}
```

### 3. File Structure

```
config/
├── database-profiles.example.json    # Template (committed to git)
├── database-profiles.json           # Fallback template (committed to git)  
└── local/
    └── database-profiles.json       # Your actual config (NOT committed)
```

### 4. Security Notes

- The `config/local/` directory is in `.gitignore` to prevent credential exposure
- Never commit actual passwords or sensitive AWS information
- Use environment variables for additional security in production

### 5. SSM Tunnel Setup

For each database environment, set up separate SSM tunnels:

```powershell
# Sandbox (port 9499)
./ssm-connect.ps1 -remoteHost 'your-sandbox-host' -remotePort 3306 -localPort 9499 -awsprofile your-sandbox-profile

# Development (port 9500) 
./ssm-connect.ps1 -remoteHost 'your-dev-host' -remotePort 3306 -localPort 9500 -awsprofile your-dev-profile

# Production (port 9501)
./ssm-connect.ps1 -remoteHost 'your-prod-host' -remotePort 3306 -localPort 9501 -awsprofile your-prod-profile
```

### 6. Environment Variables (Alternative)

You can also use environment variables for configuration:

```env
DB_HOST=localhost
DB_PORT=9499
DB_USER=your-username
DB_PASSWORD=your-password
DB_NAME=your-database

AWS_REGION=us-east-2
AWS_PROFILE=your-aws-profile
RDS_INSTANCE_IDENTIFIER=your-rds-instance
```

## Usage

Once configured, the application will:

1. Try to load `config/local/database-profiles.json` (your actual config)
2. Fall back to `config/database-profiles.json` (template)
3. Use environment variables as final fallback

The database selector will appear in the top navigation bar, allowing you to switch between configured environments.
