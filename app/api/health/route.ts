import { NextRequest, NextResponse } from 'next/server'
import { logger } from '@/lib/logger'
import { getConnectionPool } from '@/lib/database/connection-pool'

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    const healthChecks = await Promise.allSettled([
      checkAWSConnection(),
      checkDatabaseConnection(),
      checkOpenSearchConnection(),
      checkCacheConnection(),
    ])
    
    const results = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      checks: {
        aws: getCheckResult(healthChecks[0]),
        database: getCheckResult(healthChecks[1]),
        opensearch: getCheckResult(healthChecks[2]),
        cache: getCheckResult(healthChecks[3]),
      },
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
    }
    
    // Determine overall health status
    const failedChecks = Object.values(results.checks).filter(check => check.status === 'error')
    if (failedChecks.length > 0) {
      results.status = 'degraded'
    }
    
    const duration = Date.now() - startTime
    logger.info('Health check completed', { duration, status: results.status })
    
    const statusCode = results.status === 'healthy' ? 200 : 503
    
    return NextResponse.json(results, { status: statusCode })
  } catch (error) {
    const duration = Date.now() - startTime
    logger.error('Health check failed', error as Error, { duration })
    
    return NextResponse.json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
    }, { status: 500 })
  }
}

async function checkAWSConnection(): Promise<{ status: string; message: string }> {
  try {
    // With IAM Role-based authentication, we check for AWS_REGION and assume the role is attached
    if (!process.env.AWS_REGION) {
      return { status: 'warning', message: 'AWS region not configured' }
    }
    
    // TODO: Add actual AWS service health check using IAM Role
    // This could ping CloudWatch or RDS to verify IAM role permissions
    // For now, we assume if the region is set, IAM role should be available
    
    return { status: 'ok', message: 'AWS IAM Role authentication configured' }
  } catch (error) {
    return { status: 'error', message: `AWS connection failed: ${(error as Error).message}` }
  }
}

async function checkDatabaseConnection(): Promise<{ status: string; message: string; details?: any }> {
  try {
    if (!process.env.DATABASE_URL && !process.env.DB_HOST) {
      return { status: 'warning', message: 'Database connection not configured' }
    }
    
    // Use connection pool health check
    const connectionPool = getConnectionPool()
    const healthCheck = await connectionPool.healthCheck()
    
    if (healthCheck.healthy) {
      return { 
        status: 'ok', 
        message: 'Database connection pool healthy',
        details: healthCheck.details
      }
    } else {
      return { 
        status: 'error', 
        message: healthCheck.message,
        details: healthCheck.details
      }
    }
  } catch (error) {
    return { 
      status: 'error', 
      message: `Database health check failed: ${(error as Error).message}` 
    }
  }
}

async function checkOpenSearchConnection(): Promise<{ status: string; message: string }> {
  try {
    if (!process.env.OPENSEARCH_ENDPOINT) {
      return { status: 'warning', message: 'OpenSearch not configured' }
    }
    
    // TODO: Add actual OpenSearch health check
    // This would ping the OpenSearch cluster
    
    return { status: 'ok', message: 'OpenSearch configuration present' }
  } catch (error) {
    return { status: 'error', message: `OpenSearch connection failed: ${(error as Error).message}` }
  }
}

async function checkCacheConnection(): Promise<{ status: string; message: string }> {
  try {
    if (!process.env.REDIS_URL) {
      return { status: 'warning', message: 'Cache using in-memory store' }
    }
    
    // TODO: Add actual Redis connection test
    // This would attempt to connect to Redis
    
    return { status: 'ok', message: 'Redis configuration present' }
  } catch (error) {
    return { status: 'error', message: `Cache connection failed: ${(error as Error).message}` }
  }
}

function getCheckResult(result: PromiseSettledResult<{ status: string; message: string }>) {
  if (result.status === 'fulfilled') {
    return result.value
  } else {
    return { status: 'error', message: result.reason?.message || 'Unknown error' }
  }
}
