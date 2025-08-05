import { CloudWatchClient, GetMetricStatisticsCommand } from "@aws-sdk/client-cloudwatch"
import { fromIni, fromInstanceMetadata } from "@aws-sdk/credential-providers"
import { type NextRequest, NextResponse } from "next/server"
import { auth0 } from "@/lib/auth0"
import { rateLimit } from '@/lib/rate-limit'
import { apiCache, generateMetricsCacheKey, CACHE_CONFIGS } from '@/lib/cache'
import { logger, logRequest, logAwsOperation } from '@/lib/logger'

// Initialize CloudWatch client with AWS CLI profile for local dev, IAM Role for production
const getCredentials = () => {
  const isLocalDev = process.env.NODE_ENV === 'development'
  
  if (isLocalDev) {
    // Use AWS CLI profile for local development
    return fromIni({ 
      profile: process.env.AWS_PROFILE || 'default',
      // Fallback to default AWS credential chain if profile fails
      ignoreCache: false,
    })
  } else {
    // Use IAM Role for production on EC2
    return fromInstanceMetadata({
      timeout: 3000,
      maxRetries: 2,
    })
  }
}

const cloudwatchClient = new CloudWatchClient({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: getCredentials(),
})

export async function GET(request: NextRequest) {
  const requestStartTime = Date.now()
  
  try {
    // Get session following official Auth0 documentation pattern
    const session = await auth0.getSession();
    
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Apply rate limiting
    const rateLimitResult = await rateLimit(request, {
      windowMs: 5 * 60 * 1000, // 5 minutes
      maxRequests: 30, // 30 requests per 5 minutes for metrics
    })

    if (!rateLimitResult.success) {
      logRequest(request, { statusCode: 429, duration: Date.now() - requestStartTime })
      return rateLimitResult.error!
    }

    const { searchParams } = new URL(request.url)
    const instanceId = searchParams.get("instanceId") || process.env.RDS_INSTANCE_IDENTIFIER
    const hours = Number.parseInt(searchParams.get("hours") || "24")

    // Generate cache key
    const cacheKey = generateMetricsCacheKey('cloudwatch', { instanceId, hours })

    // Try to get from cache first
    const cachedData = await apiCache.get(
      cacheKey,
      async () => {
        logger.info('Fetching CloudWatch metrics from AWS', { 
          instanceId, 
          hours,
          authMethod: process.env.NODE_ENV === 'development' ? 'aws-cli-profile' : 'iam-role',
          profile: process.env.AWS_PROFILE || 'default'
        })
        
        // Check if we can access AWS services
        if (!process.env.AWS_REGION) {
          logger.warn('No AWS region configured, returning empty data')
          return {
            success: true,
            data: [],
            metadata: {
              instanceId: "No AWS region",
              lastUpdated: new Date().toISOString(),
              region: "N/A",
              error: "AWS_REGION not configured"
            }
          }
        }

        if (!instanceId) {
          logger.warn('No RDS instance ID configured, returning empty data')
          return {
            success: true,
            data: [],
            metadata: {
              instanceId: "No RDS instance configured",
              lastUpdated: new Date().toISOString(),
              region: process.env.AWS_REGION,
              error: "RDS_INSTANCE_IDENTIFIER not configured"
            }
          }
        }

        const endTime = new Date()
        const startTime = new Date(endTime.getTime() - hours * 60 * 60 * 1000)
        const awsOperationStartTime = Date.now()

        try {
          // Fetch CPU Utilization for Aurora Cluster
          const cpuCommand = new GetMetricStatisticsCommand({
            Namespace: "AWS/RDS",
            MetricName: "CPUUtilization",
            Dimensions: [
              {
                Name: "DBClusterIdentifier",
                Value: instanceId!,
              },
            ],
            StartTime: startTime,
            EndTime: endTime,
            Period: 300, // 5 minute intervals for more data points
            Statistics: ["Average"],
          })

          // Fetch Memory Utilization for Aurora Cluster
          const memoryCommand = new GetMetricStatisticsCommand({
            Namespace: "AWS/RDS",
            MetricName: "FreeableMemory",
            Dimensions: [
              {
                Name: "DBClusterIdentifier",
                Value: instanceId!,
              },
            ],
            StartTime: startTime,
            EndTime: endTime,
            Period: 300,
            Statistics: ["Average"],
          })

          // Fetch Database Connections for Aurora Cluster
          const connectionsCommand = new GetMetricStatisticsCommand({
            Namespace: "AWS/RDS",
            MetricName: "DatabaseConnections",
            Dimensions: [
              {
                Name: "DBClusterIdentifier",
                Value: instanceId!,
              },
            ],
            StartTime: startTime,
            EndTime: endTime,
            Period: 300,
            Statistics: ["Average"],
          })

          // Fetch Read IOPS for Aurora Cluster
          const readIOPSCommand = new GetMetricStatisticsCommand({
            Namespace: "AWS/RDS",
            MetricName: "ReadIOPS",
            Dimensions: [
              {
                Name: "DBClusterIdentifier",
                Value: instanceId!,
              },
            ],
            StartTime: startTime,
            EndTime: endTime,
            Period: 300,
            Statistics: ["Average"],
          })

          // Fetch Write IOPS for Aurora Cluster
          const writeIOPSCommand = new GetMetricStatisticsCommand({
            Namespace: "AWS/RDS",
            MetricName: "WriteIOPS",
            Dimensions: [
              {
                Name: "DBClusterIdentifier",
                Value: instanceId!,
              },
            ],
            StartTime: startTime,
            EndTime: endTime,
            Period: 300,
            Statistics: ["Average"],
          })

          const [cpuResponse, memoryResponse, connectionsResponse, readIOPSResponse, writeIOPSResponse] = await Promise.all([
            cloudwatchClient.send(cpuCommand),
            cloudwatchClient.send(memoryCommand),
            cloudwatchClient.send(connectionsCommand),
            cloudwatchClient.send(readIOPSCommand),
            cloudwatchClient.send(writeIOPSCommand),
          ])

          // Log debug info
          logger.info('CloudWatch API responses', {
            cpuDatapoints: cpuResponse.Datapoints?.length || 0,
            memoryDatapoints: memoryResponse.Datapoints?.length || 0,
            connectionsDatapoints: connectionsResponse.Datapoints?.length || 0,
            readIOPSDatapoints: readIOPSResponse.Datapoints?.length || 0,
            writeIOPSDatapoints: writeIOPSResponse.Datapoints?.length || 0,
            timeRange: `${startTime.toISOString()} to ${endTime.toISOString()}`
          })

          // Transform data for the chart
          const transformedData =
            cpuResponse.Datapoints?.map((datapoint, index) => {
              const timestamp = datapoint.Timestamp?.toISOString().slice(11, 16) || ""
              const memoryDatapoint = memoryResponse.Datapoints?.[index]
              const connectionsDatapoint = connectionsResponse.Datapoints?.[index]
              const readIOPSDatapoint = readIOPSResponse.Datapoints?.[index]
              const writeIOPSDatapoint = writeIOPSResponse.Datapoints?.[index]

              return {
                name: timestamp,
                cpu: Math.round(datapoint.Average || 0),
                memory: memoryDatapoint ? Math.round(((memoryDatapoint.Average || 0) / (1024 * 1024 * 1024)) * 100) / 100 : 0, // Convert to GB
                connections: Math.round(connectionsDatapoint?.Average || 0),
                readIOPS: Math.round(readIOPSDatapoint?.Average || 0),
                writeIOPS: Math.round(writeIOPSDatapoint?.Average || 0),
              }
            }).sort((a, b) => a.name.localeCompare(b.name)) || []

          const awsOperationDuration = Date.now() - awsOperationStartTime
          logAwsOperation('cloudwatch', 'getMetricStatistics', true, awsOperationDuration)

          return {
            success: true,
            data: transformedData,
            metadata: {
              instanceId,
              timeRange: `${hours} hours`,
              lastUpdated: new Date().toISOString(),
              dataPointsFound: transformedData.length,
              debugInfo: {
                cpuDatapoints: cpuResponse.Datapoints?.length || 0,
                memoryDatapoints: memoryResponse.Datapoints?.length || 0,
                connectionsDatapoints: connectionsResponse.Datapoints?.length || 0
              }
            },
          }
        } catch (awsError) {
          const awsOperationDuration = Date.now() - awsOperationStartTime
          logAwsOperation('cloudwatch', 'getMetricStatistics', false, awsOperationDuration, awsError as Error)
          throw awsError
        }
      },
      CACHE_CONFIGS.CLOUDWATCH_METRICS
    )

    const duration = Date.now() - requestStartTime
    logRequest(request, { statusCode: 200, duration })

    return NextResponse.json(cachedData)
  } catch (error) {
    const duration = Date.now() - requestStartTime
    logger.error('CloudWatch metrics error', error as Error, { 
      instanceId: new URL(request.url).searchParams.get("instanceId"),
      hours: new URL(request.url).searchParams.get("hours")
    })
    logRequest(request, { statusCode: 500, duration, error: error as Error })
    
    return NextResponse.json({
      success: false,
      data: [],
      metadata: {
        instanceId: "Connection Error",
        lastUpdated: new Date().toISOString(),
        error: "Failed to connect to CloudWatch"
      }
    }, { status: 500 })
  }
}
