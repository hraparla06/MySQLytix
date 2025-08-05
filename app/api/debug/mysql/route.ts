import mysql from 'mysql2/promise'
import { NextRequest, NextResponse } from "next/server"
import { auth0 } from "@/lib/auth0"

export async function GET(request: NextRequest) {
  try {
    // Get session following official Auth0 documentation pattern
    const session = await auth0.getSession();
    
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    console.log('Testing direct MySQL connection...')
    
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: 'performance_schema',
      ssl: {
        rejectUnauthorized: false
      },
      connectTimeout: 15000,
      multipleStatements: false
    })

    console.log('Connected successfully!')

    // Test a simple query
    const [rows] = await connection.execute('SELECT COUNT(*) as count FROM events_statements_summary_by_digest')
    
    await connection.end()
    
    console.log('Query executed successfully!')
    
    return NextResponse.json({
      success: true,
      message: 'Connection successful',
      data: rows
    })
    
  } catch (error) {
    console.error('=== DIRECT CONNECTION ERROR ===')
    console.error('Error:', error)
    console.error('Error code:', (error as any).code)
    console.error('Error message:', (error as any).message)
    console.error('================================')
    
    return NextResponse.json({
      success: false,
      error: (error as Error).message,
      code: (error as any).code
    }, { status: 500 })
  }
}
