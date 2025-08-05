import { NextRequest, NextResponse } from 'next/server'
import { aiQueryOptimizer } from '@/lib/ai-query-optimizer'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { originalQuery, explainPlan, database, performanceIssues, currentRecommendations } = body

    // Validate required fields
    if (!originalQuery || !explainPlan) {
      return NextResponse.json(
        { error: 'Missing required fields: originalQuery and explainPlan' },
        { status: 400 }
      )
    }

    // Check if AI optimization is available
    if (!aiQueryOptimizer.isAvailable()) {
      return NextResponse.json(
        { 
          error: 'AI optimization is not available',
          message: 'Please configure HUGGINGFACE_API_KEY environment variable'
        },
        { status: 503 }
      )
    }

    // Generate AI optimization
    const optimization = await aiQueryOptimizer.optimizeQuery({
      originalQuery,
      explainPlan,
      database: database || 'unknown',
      performanceIssues: performanceIssues || [],
      currentRecommendations: currentRecommendations || []
    })

    return NextResponse.json({
      success: true,
      data: optimization
    })

  } catch (error) {
    console.error('AI optimization API error:', error)
    
    return NextResponse.json(
      { 
        error: 'AI optimization failed',
        message: error instanceof Error ? error.message : 'Unknown error occurred'
      },
      { status: 500 }
    )
  }
}

// Test endpoint to check AI availability
export async function GET() {
  try {
    const isAvailable = aiQueryOptimizer.isAvailable()
    const canConnect = isAvailable ? await aiQueryOptimizer.testConnection() : false

    return NextResponse.json({
      available: isAvailable,
      connected: canConnect,
      status: canConnect ? 'ready' : isAvailable ? 'configured_but_unreachable' : 'not_configured'
    })
  } catch (error) {
    return NextResponse.json({
      available: false,
      connected: false,
      status: 'error',
      error: error instanceof Error ? error.message : 'Unknown error'
    })
  }
}
