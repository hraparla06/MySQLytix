import { DatabaseProfile } from '@/lib/database/types'

export const DEFAULT_DATABASE_PROFILES: Omit<DatabaseProfile, 'id' | 'metadata'>[] = [
  {
    name: 'Production Aurora',
    environment: 'production',
    connection: {
      host: process.env.PROD_DB_HOST || 'prod-aurora-cluster.cluster-xyz.us-east-1.rds.amazonaws.com',
      port: parseInt(process.env.PROD_DB_PORT || '3306'),
      user: process.env.PROD_DB_USER || 'admin',
      password: process.env.PROD_DB_PASSWORD || '',
      database: process.env.PROD_DB_NAME || 'mysql',
      ssl: {
        rejectUnauthorized: false
      }
    },
    awsConfig: {
      region: process.env.AWS_REGION || 'us-east-1',
      instanceId: process.env.PROD_INSTANCE_ID || 'prod-aurora-instance-1'
    }
  },
  {
    name: 'Development Aurora',
    environment: 'development',
    connection: {
      host: process.env.DEV_DB_HOST || 'dev-aurora-cluster.cluster-abc.us-east-1.rds.amazonaws.com',
      port: parseInt(process.env.DEV_DB_PORT || '3306'),
      user: process.env.DEV_DB_USER || 'admin',
      password: process.env.DEV_DB_PASSWORD || '',
      database: process.env.DEV_DB_NAME || 'mysql',
      ssl: {
        rejectUnauthorized: false
      }
    },
    awsConfig: {
      region: process.env.AWS_REGION || 'us-east-1',
      instanceId: process.env.DEV_INSTANCE_ID || 'dev-aurora-instance-1'
    }
  },
  {
    name: 'Sandbox Aurora',
    environment: 'sandbox',
    connection: {
      host: process.env.SANDBOX_DB_HOST || 'sandbox-aurora-cluster.cluster-def.us-east-1.rds.amazonaws.com',
      port: parseInt(process.env.SANDBOX_DB_PORT || '3306'),
      user: process.env.SANDBOX_DB_USER || 'admin',
      password: process.env.SANDBOX_DB_PASSWORD || '',
      database: process.env.SANDBOX_DB_NAME || 'mysql',
      ssl: {
        rejectUnauthorized: false
      }
    },
    awsConfig: {
      region: process.env.AWS_REGION || 'us-east-1',
      instanceId: process.env.SANDBOX_INSTANCE_ID || 'sandbox-aurora-instance-1'
    }
  }
]

export const getEnvironmentBadgeColor = (environment: string): string => {
  switch (environment) {
    case 'production':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'development':
      return 'bg-blue-100 text-blue-800 border-blue-200'
    case 'sandbox':
      return 'bg-green-100 text-green-800 border-green-200'
    case 'staging':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200'
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}
