import mysql from 'mysql2/promise'
import { logger } from './logger'

interface ConnectionConfig {
  host: string
  port: number
  user: string
  password: string
  database: string
  ssl?: any
  connectTimeout?: number
  acquireTimeout?: number
  timeout?: number
  reconnect?: boolean
}

const DEFAULT_CONFIG = {
  ssl: {
    rejectUnauthorized: false
  },
  connectTimeout: 30000,
}

export class MySQLConnection {
  private config: ConnectionConfig
  private connection: mysql.Connection | null = null

  constructor(database: string = 'performance_schema') {
    this.config = {
      host: process.env.DB_HOST!,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER!,
      password: process.env.DB_PASSWORD!,
      database,
      ...DEFAULT_CONFIG
    }
  }

  async connect(retries: number = 3): Promise<mysql.Connection> {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        logger.info(`Attempting MySQL connection (attempt ${attempt}/${retries})`, {
          host: this.config.host,
          port: this.config.port,
          database: this.config.database
        })

        this.connection = await mysql.createConnection(this.config)
        
        // Test the connection
        await this.connection.ping()
        
        logger.info('MySQL connection established successfully', {
          attempt,
          host: this.config.host,
          database: this.config.database
        })
        
        return this.connection

      } catch (error) {
        logger.warn(`MySQL connection attempt ${attempt} failed: ${(error as Error).message}`, {
          host: this.config.host,
          database: this.config.database,
          attemptsLeft: retries - attempt,
          errorName: (error as Error).name
        })

        if (this.connection) {
          try {
            await this.connection.end()
          } catch (endError) {
            // Ignore end errors
          }
          this.connection = null
        }

        if (attempt === retries) {
          throw new Error(`Failed to connect to MySQL after ${retries} attempts: ${(error as Error).message}`)
        }

        // Wait before retrying (exponential backoff)
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000)
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }

    throw new Error('Should not reach here')
  }

  async execute<T = any>(sql: string, params?: any[]): Promise<[T[], mysql.FieldPacket[]]> {
    if (!this.connection) {
      throw new Error('Not connected to MySQL')
    }

    try {
      return await this.connection.execute(sql, params) as [T[], mysql.FieldPacket[]]
    } catch (error) {
      logger.error(`MySQL query execution failed: ${(error as Error).message}`, error as Error, { 
        sql: sql.substring(0, 100) 
      })
      throw error
    }
  }

  async close(): Promise<void> {
    if (this.connection) {
      try {
        await this.connection.end()
        logger.info('MySQL connection closed')
      } catch (error) {
        logger.warn(`Error closing MySQL connection: ${(error as Error).message}`)
      } finally {
        this.connection = null
      }
    }
  }
}

export async function withMySQLConnection<T>(
  database: string = 'performance_schema',
  operation: (connection: MySQLConnection) => Promise<T>
): Promise<T> {
  const conn = new MySQLConnection(database)
  
  try {
    await conn.connect()
    return await operation(conn)
  } finally {
    await conn.close()
  }
}
