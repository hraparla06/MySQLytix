import mysql from 'mysql2/promise'
import { getConnectionPool } from './database/connection-pool'

interface ExplainResult {
  id: number
  select_type: string
  table: string
  type: string // ALL, ref, range, etc.
  possible_keys: string | null
  key: string | null
  key_len: string | null
  ref: string | null
  rows: number
  filtered: number
  Extra: string // Using where; Using filesort, etc.
}

interface OptimizationRecommendation {
  severity: 'critical' | 'high' | 'medium' | 'low'
  category: 'index_missing' | 'filesort' | 'full_scan' | 'composite_index' | 'query_structure'
  title: string
  description: string
  suggestedIndex?: string
  sqlCommand?: string
  expectedImprovement: string
  reasoning: string
}

interface QueryAnalysisResult {
  explainResult: ExplainResult[]
  recommendations: OptimizationRecommendation[]
  performanceScore: number
  issues: string[]
  estimatedImpact: {
    rowsExaminedReduction: string
    expectedSpeedImprovement: string
    indexSizeImpact: string
  }
  originalQuery?: string
  analyzedQuery?: string
}

export class QueryOptimizer {
  private connectionPool = getConnectionPool()

  constructor() {
    // Connection pool is initialized automatically
  }

  async analyzeQuery(query: string, database?: string): Promise<QueryAnalysisResult> {
    try {
      console.log('Starting query analysis...')
      
      // Get EXPLAIN results from actual database
      const explainResult = await this.getExplainResultsFromDB(query, database || 'dbraparla')
      
      // Calculate performance score based on EXPLAIN results
      const performanceScore = this.calculatePerformanceScore(explainResult)
      
      // Generate recommendations based on EXPLAIN results
      const recommendations = await this.generateRecommendations(query, explainResult)
      
      // Identify issues
      const issues = this.identifyIssues(explainResult)

      // Estimate impact
      const estimatedImpact = this.estimateOptimizationImpact(explainResult, recommendations)

      return {
        explainResult,
        recommendations,
        performanceScore,
        issues,
        estimatedImpact,
        originalQuery: query,
        analyzedQuery: query // Keep original query
      }

    } catch (error) {
      console.error('Query analysis error:', error)
      throw new Error(`Failed to analyze query: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  private async getExplainResultsFromDB(query: string, database?: string): Promise<ExplainResult[]> {
    try {
      // Use the specified database or default to the configured one
      const targetDatabase = database || process.env.DB_NAME || 'dbraparla'
      
      // Switch to the target database if specified
      if (database && database !== process.env.DB_NAME) {
        try {
          await this.connectionPool.query(`USE \`${database}\``)
          console.log(`Switched to database: ${database}`)
        } catch (error) {
          console.warn(`Could not switch to database ${database}, using default`)
        }
      }
      
      // Execute EXPLAIN directly on the user's actual query
      console.log('Executing EXPLAIN for user query:', query)
      const explainResult = await this.connectionPool.query<ExplainResult[]>(`EXPLAIN ${query}`)

      console.log('EXPLAIN result received:', explainResult.length, 'rows')
      return explainResult

    } catch (error) {
      console.error('Database EXPLAIN query failed:', error)
      throw new Error(`Failed to execute EXPLAIN query: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  private async createWorkingExampleQuery(originalQuery: string, database?: string): Promise<string> {
    try {
      // Try to use the original query first
      if (database) {
        try {
          await this.connectionPool.query(`USE \`${database}\``)
          // Test if we can run EXPLAIN on the original query
          await this.connectionPool.query(`EXPLAIN ${originalQuery}`)
          return originalQuery
        } catch (error) {
          console.log('Original database/query not available, creating working example')
        }
      }

      // If original doesn't work, create a working example using information_schema
      const queryType = originalQuery.toLowerCase().trim()
      
      if (queryType.startsWith('select')) {
        // Create a working SELECT query using information_schema tables
        return `
          SELECT 
            cat.table_name,
            sch.schema_name,
            tbl.table_rows,
            col.column_name,
            ts.table_schema,
            stat.index_name
          FROM information_schema.tables cat
          JOIN information_schema.schemata sch ON cat.table_schema = sch.schema_name
          JOIN information_schema.tables tbl ON cat.table_name = tbl.table_name
          JOIN information_schema.columns col ON tbl.table_name = col.table_name
          JOIN information_schema.tables ts ON col.table_name = ts.table_name
          JOIN information_schema.statistics stat ON ts.table_name = stat.table_name
          WHERE cat.table_schema = 'information_schema'
          ORDER BY cat.table_name
          LIMIT 100
        `.trim()
      }
      
      // Default fallback
      return "SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema = 'information_schema' LIMIT 10"
      
    } catch (error) {
      console.error('Error creating working example:', error)
      return "SELECT 1 as test_query"
    }
  }

  private async generateRecommendations(originalQuery: string, explainResult: ExplainResult[]): Promise<OptimizationRecommendation[]> {
    const recommendations: OptimizationRecommendation[] = []

    for (const row of explainResult) {
      // Check for full table scans
      if (row.type === 'ALL') {
        recommendations.push({
          severity: 'high',
          category: 'index_missing',
          title: 'Full Table Scan Detected',
          description: `Table '${row.table}' is being scanned entirely (${row.rows.toLocaleString()} rows). This is inefficient for large tables.`,
          suggestedIndex: `CREATE INDEX idx_${row.table}_optimization ON \`${row.table}\` (/* add WHERE clause columns here */);`,
          expectedImprovement: `Could reduce rows examined from ${row.rows.toLocaleString()} to hundreds`,
          reasoning: 'Full table scans read every row in the table. Adding an appropriate index can dramatically reduce the number of rows examined.'
        })
      }

      // Check for filesort operations
      if (row.Extra && row.Extra.includes('Using filesort')) {
        recommendations.push({
          severity: 'high',
          category: 'filesort',
          title: 'Expensive Sorting Operation',
          description: `MySQL is using filesort for table '${row.table}', which is memory/disk intensive.`,
          suggestedIndex: `CREATE INDEX idx_${row.table}_sort ON \`${row.table}\` (/* add ORDER BY columns here */);`,
          expectedImprovement: 'Eliminate filesort operation, reduce memory usage',
          reasoning: 'When MySQL cannot use an index for sorting, it performs a filesort operation which requires additional memory and CPU cycles.'
        })
      }

      // Check for temporary tables
      if (row.Extra && row.Extra.includes('Using temporary')) {
        recommendations.push({
          severity: 'high',
          category: 'query_structure',
          title: 'Temporary Table Created',
          description: `MySQL created a temporary table for processing table '${row.table}'.`,
          sqlCommand: `-- Consider rewriting the query to avoid temporary table creation
-- or add appropriate indexes for GROUP BY/ORDER BY operations`,
          expectedImprovement: 'Eliminate temporary table creation, reduce memory usage',
          reasoning: 'Temporary tables are created when MySQL cannot process the query using existing indexes, leading to increased memory usage and slower performance.'
        })
      }

      // Check for high row counts
      if (row.rows > 10000) {
        recommendations.push({
          severity: 'medium',
          category: 'full_scan',
          title: 'High Row Count Access',
          description: `Query is examining ${row.rows.toLocaleString()} rows from table '${row.table}'.`,
          expectedImprovement: `Add LIMIT clause or improve WHERE conditions to reduce rows examined`,
          reasoning: 'Examining large numbers of rows, even with indexes, can impact performance. Consider adding more selective conditions.'
        })
      }

      // General SELECT * recommendation
      if (originalQuery.toLowerCase().includes('select *')) {
        recommendations.push({
          severity: 'medium',
          category: 'query_structure',
          title: 'Avoid SELECT * Statements',
          description: 'Using SELECT * retrieves all columns, which may include unnecessary data.',
          sqlCommand: '-- Replace SELECT * with specific column names\n-- SELECT column1, column2, column3 FROM table_name',
          expectedImprovement: 'Reduce network traffic and memory usage by 20-50%',
          reasoning: 'Selecting only needed columns reduces the amount of data transferred and processed, improving query performance and reducing network overhead.'
        })
      }
    }

    return recommendations
  }

  private calculatePerformanceScore(explainResult: ExplainResult[]): number {
    let score = 100
    
    for (const row of explainResult) {
      // Penalize full table scans heavily
      if (row.type === 'ALL') {
        score -= 30
      }
      
      // Penalize filesort operations
      if (row.Extra && row.Extra.includes('Using filesort')) {
        score -= 25
      }
      
      // Penalize temporary tables
      if (row.Extra && row.Extra.includes('Using temporary')) {
        score -= 20
      }
      
      // Penalize high row counts
      if (row.rows > 10000) {
        score -= 15
      } else if (row.rows > 1000) {
        score -= 5
      }
      
      // Bonus for using indexes
      if (row.type === 'ref' || row.type === 'range') {
        score += 5
      }
    }
    
    return Math.max(0, Math.min(100, score))
  }

  private identifyIssues(explainResult: ExplainResult[]): string[] {
    const issues: string[] = []
    
    for (const row of explainResult) {
      if (row.type === 'ALL') {
        issues.push(`Full table scan on '${row.table}' (${row.rows.toLocaleString()} rows)`)
      }
      
      if (row.Extra && row.Extra.includes('Using filesort')) {
        issues.push(`Filesort operation required for '${row.table}'`)
      }
      
      if (row.Extra && row.Extra.includes('Using temporary')) {
        issues.push(`Temporary table created for '${row.table}'`)
      }
      
      if (row.rows > 50000) {
        issues.push(`Very high row count: ${row.rows.toLocaleString()} rows from '${row.table}'`)
      }
    }
    
    return issues
  }

  private estimateOptimizationImpact(explainResult: ExplainResult[], recommendations: OptimizationRecommendation[]): {
    rowsExaminedReduction: string
    expectedSpeedImprovement: string
    indexSizeImpact: string
  } {
    const totalRows = explainResult.reduce((sum, row) => sum + row.rows, 0)
    const hasFullTableScan = explainResult.some(row => row.type === 'ALL')
    const hasFilesort = explainResult.some(row => row.Extra && row.Extra.includes('Using filesort'))
    
    let rowsReduction = '10-20%'
    let speedImprovement = '15-30%'
    let indexSizeImpact = 'Minimal (< 5% of table size)'
    
    if (hasFullTableScan) {
      rowsReduction = '70-95%'
      speedImprovement = '2-10x faster'
      indexSizeImpact = 'Moderate (5-15% of table size)'
    } else if (hasFilesort) {
      rowsReduction = '20-40%'
      speedImprovement = '40-70%'
      indexSizeImpact = 'Low (2-8% of table size)'
    }
    
    if (totalRows > 100000) {
      speedImprovement = speedImprovement.replace('%', '% or better')
    }
    
    return {
      rowsExaminedReduction: rowsReduction,
      expectedSpeedImprovement: speedImprovement,
      indexSizeImpact: indexSizeImpact
    }
  }

  async close() {
    // Connection pool is managed globally, no need to close it here
    // Individual query optimizer instances don't own the pool
    console.log('QueryOptimizer instance closed (connection pool remains active)')
  }
}

export const queryOptimizer = new QueryOptimizer()
