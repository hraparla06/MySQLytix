import { auth0 } from "@/lib/auth0"
import { NextRequest, NextResponse } from "next/server"
import { rateLimit } from '@/lib/rate-limit'
import { apiCache, generateMetricsCacheKey, CACHE_CONFIGS } from '@/lib/cache'
import { logger, logRequest, logAwsOperation } from '@/lib/logger'
import { withMySQLConnection } from '@/lib/mysql-connection'

async function handler(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    const { searchParams } = new URL(request.url)
    let maxQueries = Number.parseInt(searchParams.get("maxQueries") || "20")
    
    // Sanitize maxQueries to prevent SQL injection and ensure reasonable bounds
    if (isNaN(maxQueries) || maxQueries < 1 || maxQueries > 100) {
      maxQueries = 20
    }

    // Check rate limiting
    const rateLimitResult = await rateLimit(request, {
      windowMs: 60000, // 1 minute
      maxRequests: 20   // 20 requests per minute
    })
    if (!rateLimitResult.success) {
      return rateLimitResult.error!
    }

    // Check cache first and fetch if needed
    const cacheKey = generateMetricsCacheKey('slow-queries', { maxQueries })
    
    const result = await apiCache.get(
      cacheKey,
      async () => {
        logger.info('Cache miss - fetching real-time slow queries from Performance Schema', { maxQueries })
        
        // Check for required database configuration
        if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_PASSWORD) {
          logger.warn('Missing database configuration')
          return {
            success: true,
            data: [],
            message: "Database credentials not configured. Configure Aurora database access to view slow queries."
          }
        }

        return await withMySQLConnection('performance_schema', async (conn) => {
          logger.info('Connected to Performance Schema successfully')

          // Get real-time slow queries from Performance Schema - FULL QUERY TEXT
          const [rows] = await conn.execute(`
            SELECT 
              COALESCE(QUERY_SAMPLE_TEXT, DIGEST_TEXT) as query,
              ROUND(AVG_TIMER_WAIT/1000000000000, 2) as avg_time,
              ROUND(MAX_TIMER_WAIT/1000000000000, 2) as max_time,
              SUM_ROWS_EXAMINED as rowsExamined,
              SCHEMA_NAME as db,
              COUNT_STAR as executions,
              LAST_SEEN,
              ROUND(SUM_LOCK_TIME/1000000000000, 2) as total_lock_time
            FROM events_statements_summary_by_digest 
            WHERE AVG_TIMER_WAIT/1000000000000 > 0.01
              AND SCHEMA_NAME IS NOT NULL
              AND SCHEMA_NAME NOT IN ('performance_schema', 'information_schema', 'mysql', 'sys')
            ORDER BY AVG_TIMER_WAIT DESC 
            LIMIT ${maxQueries}
          `)

          // Transform the data
          const allQueries = (rows as any[]).map(row => ({
            query: row.query,
            time: `${row.avg_time}s`,
            maxTime: `${row.max_time}s`,
            rowsExamined: row.rowsExamined || 0,
            db: row.db || 'unknown',
            executions: row.executions || 1,
            lastSeen: row.LAST_SEEN,
            status: 'completed',
            lockTime: row.total_lock_time || 0,
          }))

          logger.info('Performance Schema queries fetched successfully', { 
            total: allQueries.length 
          })

          return {
            success: true,
            data: allQueries,
            metadata: {
              source: 'performance_schema',
              lastUpdated: new Date().toISOString(),
              totalQueries: allQueries.length,
              timeWindow: '24 hours',
            },
          }
        })
      },
      CACHE_CONFIGS.SLOW_QUERIES
    )

    const duration = Date.now() - startTime
    logAwsOperation('rds', 'performanceSchemaQuery', true, duration)
    logRequest(request, { statusCode: 200, duration })
    
    return NextResponse.json(result)

  } catch (error) {
    const duration = Date.now() - startTime
    logger.error(`Slow queries API error: ${(error as Error).message}`)
    logRequest(request, { statusCode: 500, duration })
    
    return NextResponse.json({
      success: false,
      data: [],
      message: "Failed to connect to Aurora Performance Schema. Check your database credentials and network access."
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


