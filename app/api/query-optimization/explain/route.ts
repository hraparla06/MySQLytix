import { NextRequest, NextResponse } from 'next/server'
import { queryOptimizer } from '@/lib/query-optimizer'

interface ExplainAnalysisRequest {
  query: string
  database?: string
}

export async function POST(req: NextRequest) {
  try {
    // Check authentication - temporarily skip for testing
    // const session = await getSession()
    // if (!session) {
    //   return NextResponse.json(
    //     { error: 'Authentication required' },
    //     { status: 401 }
    //   )
    // }
    const body: ExplainAnalysisRequest = await req.json()
    
    if (!body.query) {
      return NextResponse.json(
        { error: 'Query is required' },
        { status: 400 }
      )
    }

    // Clean and validate the query
    const cleanQuery = body.query.trim()
    if (!cleanQuery.toLowerCase().startsWith('select')) {
      return NextResponse.json(
        { error: 'Only SELECT queries are supported for EXPLAIN analysis' },
        { status: 400 }
      )
    }

    // Perform EXPLAIN analysis
    const analysisResult = await queryOptimizer.analyzeQuery(cleanQuery, body.database)

    return NextResponse.json({
      success: true,
      data: analysisResult,
      metadata: {
        analyzedAt: new Date().toISOString(),
        query: cleanQuery,
        database: body.database || 'default'
      }
    })

  } catch (error) {
    console.error('EXPLAIN analysis error:', error)
    
    return NextResponse.json(
      { 
        success: false,
        error: 'EXPLAIN analysis failed',
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        details: 'Check database connectivity and ensure the query is valid'
      },
      { status: 500 }
    )
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}
