import { auth0 } from "@/lib/auth0"
import { NextRequest, NextResponse } from "next/server"
import { rateLimit } from '@/lib/rate-limit'
import { apiCache, generateMetricsCacheKey, CACHE_CONFIGS } from '@/lib/cache'
import { logger, logRequest, logAwsOperation } from '@/lib/logger'
import { withMySQLConnection } from '@/lib/mysql-connection'

async function handler(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    // Apply rate limiting
    const rateLimitResult = await rateLimit(request, {
      windowMs: 5 * 60 * 1000, // 5 minutes
      maxRequests: 20, // 20 requests per 5 minutes
    })

    if (!rateLimitResult.success) {
      logRequest(request, { statusCode: 429, duration: Date.now() - startTime })
      return rateLimitResult.error!
    }

    // Generate cache key
    const cacheKey = generateMetricsCacheKey('index-analysis', {})

    // Use caching for index analysis (longer cache since indexes don't change frequently)
    const cachedData = await apiCache.get(
      cacheKey,
      async () => {
        logger.info('Fetching index analysis from Aurora')
        
        // Check for required database configuration
        if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_PASSWORD) {
          logger.warn('Missing database configuration')
          return {
            success: true,
            data: [],
            message: "Database credentials not configured. Configure Aurora database access to view index analysis."
          }
        }

        try {
          return await withMySQLConnection(process.env.DB_NAME, async (conn) => {
            logger.info('Connected to Aurora successfully for index analysis')

            // Get all indexes in the database
            const [indexes] = await conn.execute(`
              SELECT 
                s.TABLE_SCHEMA,
                s.TABLE_NAME,
                s.INDEX_NAME,
                s.COLUMN_NAME,
                s.SEQ_IN_INDEX,
                s.NON_UNIQUE,
                s.INDEX_TYPE,
                t.DATA_LENGTH,
                t.INDEX_LENGTH,
                t.CREATE_TIME,
                t.UPDATE_TIME
              FROM information_schema.STATISTICS s
              LEFT JOIN information_schema.TABLES t ON s.TABLE_SCHEMA = t.TABLE_SCHEMA AND s.TABLE_NAME = t.TABLE_NAME
              WHERE s.TABLE_SCHEMA = ?
              AND s.TABLE_SCHEMA NOT IN ('information_schema', 'performance_schema', 'mysql', 'sys')
              ORDER BY s.TABLE_NAME, s.INDEX_NAME, s.SEQ_IN_INDEX
            `, [process.env.DB_NAME])

            // Get index usage statistics from Performance Schema
            const [indexUsage] = await conn.execute(`
              SELECT 
                OBJECT_SCHEMA,
                OBJECT_NAME,
                INDEX_NAME,
                COUNT_READ,
                COUNT_WRITE,
                COUNT_FETCH,
                SUM_TIMER_READ,
                SUM_TIMER_WRITE,
                SUM_TIMER_FETCH
              FROM performance_schema.table_io_waits_summary_by_index_usage
              WHERE OBJECT_SCHEMA = ?
              AND COUNT_READ + COUNT_WRITE + COUNT_FETCH > 0
            `, [process.env.DB_NAME])

            // Process and analyze indexes
            const indexMap = new Map()
            
            // Group indexes by table and index name
            ;(indexes as any[]).forEach(row => {
              const key = `${row.TABLE_NAME}.${row.INDEX_NAME}`
              if (!indexMap.has(key)) {
                indexMap.set(key, {
                  table: row.TABLE_NAME,
                  index: row.INDEX_NAME,
                  columns: [],
                  nonUnique: row.NON_UNIQUE === 1,
                  indexType: row.INDEX_TYPE,
                  dataLength: row.DATA_LENGTH || 0,
                  indexLength: row.INDEX_LENGTH || 0,
                  createTime: row.CREATE_TIME,
                  updateTime: row.UPDATE_TIME,
                  usage: null
                })
              }
              
              const indexInfo = indexMap.get(key)
              indexInfo.columns.push({
                name: row.COLUMN_NAME,
                position: row.SEQ_IN_INDEX
              })
            })

            // Add usage statistics
            ;(indexUsage as any[]).forEach(row => {
              const key = `${row.OBJECT_NAME}.${row.INDEX_NAME}`
              if (indexMap.has(key)) {
                const indexInfo = indexMap.get(key)
                indexInfo.usage = {
                  reads: row.COUNT_READ,
                  writes: row.COUNT_WRITE,
                  fetches: row.COUNT_FETCH,
                  totalOps: row.COUNT_READ + row.COUNT_WRITE + row.COUNT_FETCH
                }
              }
            })

            // Analyze and categorize indexes
            const analysisResults = []
            
            for (const [key, indexInfo] of indexMap) {
              const analysis = analyzeIndex(indexInfo)
              analysisResults.push({
                index: indexInfo.index,
                table: indexInfo.table,
                size: formatBytes(indexInfo.indexLength),
                lastUsed: getLastUsedTime(indexInfo),
                type: analysis.type,
                impactScore: analysis.impactScore,
                recommendation: analysis.recommendation,
                columns: indexInfo.columns.map((c: any) => c.name).join(', '),
                usage: indexInfo.usage,
                createdDate: indexInfo.createTime || 'Unknown'
              })
            }

            const duration = Date.now() - startTime
            logAwsOperation('rds', 'indexAnalysis', true, duration)

            logger.info('Index analysis completed successfully', { 
              totalIndexes: analysisResults.length
            })

            return {
              success: true,
              data: analysisResults,
              metadata: {
                source: 'information_schema + performance_schema',
                lastUpdated: new Date().toISOString(),
                totalIndexes: analysisResults.length,
                database: process.env.DB_NAME,
              },
            }
          })

        } catch (dbError) {
          const duration = Date.now() - startTime
          logAwsOperation('rds', 'indexAnalysis', false, duration, dbError as Error)
          
          logger.error('Index analysis error', dbError as Error, {
            host: process.env.DB_HOST,
            database: process.env.DB_NAME
          })
          
          throw dbError
        }
      },
      { ttl: 5 * 60 * 1000 } // 5 minute cache for index analysis
    )

    const duration = Date.now() - startTime
    logRequest(request, { statusCode: 200, duration })

    return NextResponse.json(cachedData)
  } catch (error) {
    const duration = Date.now() - startTime
    logger.error('Index analysis API error', error as Error)
    logRequest(request, { statusCode: 500, duration, error: error as Error })
    
    return NextResponse.json({
      success: false,
      data: [],
      message: "Failed to connect to Aurora for index analysis. Check your database credentials and network access."
    }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get session following official Auth0 documentation pattern
    const session = await auth0.getSession();
    const user = session?.user;
    
    if (!user) {
      return NextResponse.json(
        { error: "Not authenticated" }, 
        { status: 401 }
      );
    }
    
    return handler(request);
    
  } catch (error) {
    console.error('Auth error:', error);
    return NextResponse.json(
      { error: "Authentication failed" }, 
      { status: 500 }
    );
  }
}

// Helper function to analyze index effectiveness
function analyzeIndex(indexInfo: any): { type: string, impactScore: number, recommendation: string } {
  const usage = indexInfo.usage
  const sizeBytes = indexInfo.indexLength || 0
  const sizeMB = sizeBytes / (1024 * 1024)
  
  // Primary key is always needed
  if (indexInfo.index === 'PRIMARY') {
    return {
      type: 'primary_key',
      impactScore: 1,
      recommendation: 'Primary key - essential for table structure.'
    }
  }
  
  // No usage data available
  if (!usage) {
    if (sizeMB > 50) {
      return {
        type: 'unused',
        impactScore: 8,
        recommendation: `DROP INDEX ${indexInfo.index} ON ${indexInfo.table}; -- Large unused index (${formatBytes(sizeBytes)})`
      }
    }
    return {
      type: 'no_usage_data',
      impactScore: 5,
      recommendation: 'No usage data available - monitor Performance Schema for usage patterns.'
    }
  }
  
  // Completely unused
  if (usage.totalOps === 0) {
    return {
      type: 'unused',
      impactScore: Math.min(10, Math.floor(sizeMB / 10) + 7),
      recommendation: `DROP INDEX ${indexInfo.index} ON ${indexInfo.table}; -- Unused index wasting ${formatBytes(sizeBytes)}`
    }
  }
  
  // Very low usage
  if (usage.totalOps < 10 && sizeMB > 10) {
    return {
      type: 'rarely_used',
      impactScore: 7,
      recommendation: `Consider dropping ${indexInfo.index} - very low usage (${usage.totalOps} operations) for ${formatBytes(sizeBytes)}`
    }
  }
  
  // Good usage
  if (usage.totalOps > 1000) {
    return {
      type: 'well_optimized',
      impactScore: 2,
      recommendation: 'Index is performing well with good usage patterns.'
    }
  }
  
  // Moderate usage
  return {
    type: 'moderate_usage',
    impactScore: 4,
    recommendation: 'Index has moderate usage - monitor for optimization opportunities.'
  }
}

// Helper function to format bytes
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + sizes[i]
}

// Helper function to get last used time
function getLastUsedTime(indexInfo: any): string {
  if (!indexInfo.usage || indexInfo.usage.totalOps === 0) {
    return 'Never'
  }
  
  // This is an approximation since Performance Schema doesn't track exact timestamps
  if (indexInfo.usage.totalOps > 1000) {
    return 'Recent (high usage)'
  } else if (indexInfo.usage.totalOps > 100) {
    return 'Recent (moderate usage)'
  } else {
    return 'Recent (low usage)'
  }
}
