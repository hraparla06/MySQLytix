import { auth0 } from "@/lib/auth0"
import { NextRequest, NextResponse } from "next/server"
import { withMySQLConnection } from '@/lib/mysql-connection'

async function handler(request: NextRequest) {
  try {
    console.log('=== SIMPLE SLOW QUERIES TEST ===')
    
    const result = await withMySQLConnection('performance_schema', async (conn) => {
      console.log('✅ Connected to Performance Schema!')

      // Simple query to get slow queries (lowered threshold) - GET FULL QUERY TEXT
      const [rows] = await conn.execute(`
        SELECT 
          COALESCE(QUERY_SAMPLE_TEXT, DIGEST_TEXT) as query,
          ROUND(AVG_TIMER_WAIT/1000000000000, 2) as avg_time,
          SUM_ROWS_EXAMINED as rowsExamined,
          SCHEMA_NAME as db,
          COUNT_STAR as executions,
          LAST_SEEN
        FROM events_statements_summary_by_digest 
        WHERE AVG_TIMER_WAIT/1000000000000 > 0.01
          AND SCHEMA_NAME IS NOT NULL
          AND SCHEMA_NAME NOT IN ('performance_schema', 'information_schema', 'mysql', 'sys')
        ORDER BY AVG_TIMER_WAIT DESC 
        LIMIT 20
      `)

      console.log(`✅ Found ${(rows as any[]).length} slow queries`)

      // Transform the data
      return (rows as any[]).map(row => ({
        query: row.query,
        time: `${row.avg_time}s`,
        maxTime: `${row.avg_time}s`,
        rowsExamined: row.rowsExamined || 0,
        db: row.db || 'unknown',
        executions: row.executions || 1,
        lastSeen: row.LAST_SEEN,
        status: 'completed',
        lockTime: 0,
      }))
    })

    return NextResponse.json({
      success: true,
      data: result,
      metadata: {
        source: 'performance_schema',
        totalQueries: result.length,
        lastUpdated: new Date().toISOString()
      }
    })

  } catch (error) {
    console.error('=== SIMPLE API ERROR ===')
    console.error('Error:', error)
    console.error('Error code:', (error as any).code)
    console.error('Error message:', (error as any).message)
    console.error('========================')
    
    return NextResponse.json({
      success: false,
      data: [],
      message: `Connection failed: ${(error as Error).message}`,
      error: (error as any).code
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
