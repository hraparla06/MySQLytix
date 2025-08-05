import mysql from 'mysql2/promise'

interface PoolConfig {
  host: string
  port: number
  user: string
  password: string
  database: string
  connectionLimit: number
  acquireTimeout: number
  queueLimit: number
  ssl?: {
    rejectUnauthorized: boolean
  }
}

interface PoolStatus {
  totalConnections: number
  activeConnections: number
  idleConnections: number
  queuedRequests: number
}

interface PoolStatistics {
  totalQueries: number
  successfulQueries: number
  failedQueries: number
  averageQueryTime: number
  peakConnections: number
  uptime: number
}

export class DatabaseConnectionPool {
  private pool: mysql.Pool | null = null
  private statistics: PoolStatistics
  private startTime: number

  constructor() {
    this.startTime = Date.now()
    this.statistics = {
      totalQueries: 0,
      successfulQueries: 0,
      failedQueries: 0,
      averageQueryTime: 0,
      peakConnections: 0,
      uptime: 0
    }
    this.initializePool()
  }

  private initializePool(): void {
    try {
      const config: PoolConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '3306'),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'test',
        connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10'),
        acquireTimeout: parseInt(process.env.DB_ACQUIRE_TIMEOUT || '60000'),
        queueLimit: parseInt(process.env.DB_QUEUE_LIMIT || '0'),
        // Enable SSL for AWS RDS (required when require_secure_transport=ON)
        ssl: {
          rejectUnauthorized: false
        }
      }

      console.log(`Database connection config: ${config.host}:${config.port}/${config.database} (user: ${config.user})`)
      this.pool = mysql.createPool(config)

      // Set up event listeners for monitoring
      this.setupEventListeners()

      console.log('Database connection pool initialized successfully')
    } catch (error) {
      console.error('Failed to initialize database connection pool:', error)
      throw error
    }
  }

  private setupEventListeners(): void {
    if (!this.pool) return

    // MySQL2 pools don't have the same event listeners as individual connections
    // We'll implement monitoring through the pool's internal properties instead
    console.log('Database connection pool event monitoring initialized')
  }

  private reconnect(): void {
    if (this.pool) {
      this.pool.end().then(() => {
        console.log('Old pool connections closed')
        this.initializePool()
      }).catch((error) => {
        console.error('Error closing pool:', error)
        this.initializePool()
      })
    }
  }

  async query<T = any>(sql: string, values?: any[]): Promise<T> {
    if (!this.pool) {
      throw new Error('Database connection pool not initialized')
    }

    const startTime = Date.now()
    this.statistics.totalQueries++

    try {
      const [rows] = await this.pool.execute(sql, values)
      
      const queryTime = Date.now() - startTime
      this.updateStatistics(queryTime, true)
      
      return rows as T
    } catch (error) {
      this.updateStatistics(Date.now() - startTime, false)
      console.error('Database query failed:', error)
      throw error
    }
  }

  async getConnection(): Promise<mysql.PoolConnection> {
    if (!this.pool) {
      throw new Error('Database connection pool not initialized')
    }

    try {
      return await this.pool.getConnection()
    } catch (error) {
      console.error('Failed to get connection from pool:', error)
      throw error
    }
  }

  getStatus(): PoolStatus {
    if (!this.pool) {
      return {
        totalConnections: 0,
        activeConnections: 0,
        idleConnections: 0,
        queuedRequests: 0
      }
    }

    return {
      totalConnections: (this.pool as any)._allConnections?.length || 0,
      activeConnections: (this.pool as any)._acquiringConnections?.length || 0,
      idleConnections: (this.pool as any)._freeConnections?.length || 0,
      queuedRequests: (this.pool as any)._connectionQueue?.length || 0
    }
  }

  getStatistics(): PoolStatistics {
    this.statistics.uptime = Math.floor((Date.now() - this.startTime) / 1000)
    return { ...this.statistics }
  }

  private updateStatistics(queryTime: number, success: boolean): void {
    if (success) {
      this.statistics.successfulQueries++
    } else {
      this.statistics.failedQueries++
    }

    // Update average query time
    const totalSuccessful = this.statistics.successfulQueries
    if (totalSuccessful > 0) {
      this.statistics.averageQueryTime = 
        (this.statistics.averageQueryTime * (totalSuccessful - 1) + queryTime) / totalSuccessful
    }

    // Update peak connections
    const status = this.getStatus()
    if (status.totalConnections > this.statistics.peakConnections) {
      this.statistics.peakConnections = status.totalConnections
    }
  }

  async healthCheck(): Promise<{ healthy: boolean; message: string; details?: any }> {
    try {
      const testQuery = 'SELECT 1 as test'
      const result = await this.query(testQuery)
      
      const status = this.getStatus()
      
      return {
        healthy: true,
        message: 'Database connection pool is healthy',
        details: {
          status,
          statistics: this.getStatistics(),
          testResult: result
        }
      }
    } catch (error) {
      return {
        healthy: false,
        message: 'Database connection pool health check failed',
        details: {
          error: error instanceof Error ? error.message : 'Unknown error',
          status: this.getStatus()
        }
      }
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end()
      this.pool = null
      console.log('Database connection pool closed')
    }
  }
}

// Singleton instance
let connectionPoolInstance: DatabaseConnectionPool | null = null

export function getConnectionPool(): DatabaseConnectionPool {
  if (!connectionPoolInstance) {
    connectionPoolInstance = new DatabaseConnectionPool()
  }
  return connectionPoolInstance
}

export default getConnectionPool
