import { NextRequest, NextResponse } from 'next/server'
import mysql from 'mysql2/promise'

export async function GET(req: NextRequest) {
  try {
    // Test database connection with SSL
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'dbraparla',
      ssl: {
        rejectUnauthorized: false
      }
    })

    // Test a simple EXPLAIN query
    const testQuery = "SELECT * FROM information_schema.tables LIMIT 1"
    
    try {
      const [explainRows] = await connection.query(`EXPLAIN ${testQuery}`)
      await connection.end()
      
      return NextResponse.json({
        success: true,
        message: 'EXPLAIN functionality working!',
        testQuery,
        explainResult: explainRows,
        connectionInfo: {
          host: process.env.DB_HOST || 'localhost',
          port: process.env.DB_PORT || '3306',
          database: process.env.DB_NAME || 'dbraparla'
        }
      })
    } catch (queryError) {
      await connection.end()
      throw queryError
    }

  } catch (error) {
    console.error('EXPLAIN test error:', error)
    
    return NextResponse.json({
      success: false,
      error: 'EXPLAIN test failed',
      message: error instanceof Error ? error.message : 'Unknown error',
      connectionInfo: {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || '3306',
        database: process.env.DB_NAME || 'dbraparla'
      }
    }, { status: 500 })
  }
}
