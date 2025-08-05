import { NextRequest, NextResponse } from 'next/server'
import { sagemakerOptimizer } from '@/lib/ai/sagemaker-optimizer'
import { apiCache } from '@/lib/cache'

interface RequestBody {
  query: string
  explainPlan: any[]
  context: {
    database: string
    executionTime?: string
    rowsExamined?: number
    frequency?: number
  }
}

export async function POST(request: NextRequest) {
  try {
    // Check if AI recommendations are enabled
    if (process.env.ENABLE_AI_RECOMMENDATIONS !== 'true') {
      return NextResponse.json(
        { error: 'AI recommendations are not enabled' },
        { status: 400 }
      )
    }

    // Validate SageMaker configuration
    if (!process.env.SAGEMAKER_ENDPOINT_NAME) {
      return NextResponse.json(
        { error: 'SageMaker endpoint not configured' },
        { status: 500 }
      )
    }

    const body: RequestBody = await request.json()

    // Validate request body
    if (!body.query || !body.context?.database) {
      return NextResponse.json(
        { error: 'Missing required fields: query and context.database' },
        { status: 400 }
      )
    }

    console.log('🔍 Processing AI optimization request:', {
      database: body.context.database,
      queryLength: body.query.length,
      explainPlanSize: body.explainPlan?.length || 0
    })

    // Get AI recommendations using singleton instance
    const startTime = Date.now()
    const aiResponse = await sagemakerOptimizer.optimizeQuery({
      query: body.query,
      explainPlan: body.explainPlan,
      context: body.context
    })

    const processingTime = Date.now() - startTime
    console.log(`✅ AI optimization completed in ${processingTime}ms`)

    // Get cache statistics
    const cacheStats = apiCache.getStats()

    // Add metadata to response
    const response = {
      ...aiResponse,
      metadata: {
        provider: 'sagemaker',
        model: process.env.AI_MODEL_NAME || 'qwen2.5-coder-7b-instruct',
        endpoint: process.env.SAGEMAKER_ENDPOINT_NAME,
        processingTimeMs: processingTime,
        timestamp: new Date().toISOString(),
        cache: {
          totalEntries: cacheStats.size,
          cacheKeys: cacheStats.keys.length
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: response
    })

  } catch (error) {
    console.error('SageMaker optimization API error:', error)

    // Return error response
    return NextResponse.json(
      {
        success: false,
        error: 'AI optimization failed',
        details: error instanceof Error ? error.message : 'Unknown error',
        fallbackRecommended: true
      },
      { status: 500 }
    )
  }
}

// Health check endpoint
export async function GET() {
  try {
    if (process.env.ENABLE_AI_RECOMMENDATIONS !== 'true') {
      return NextResponse.json({
        status: 'disabled',
        message: 'AI recommendations are not enabled'
      })
    }

    if (!process.env.SAGEMAKER_ENDPOINT_NAME) {
      return NextResponse.json({
        status: 'misconfigured',
        message: 'SageMaker endpoint not configured'
      })
    }

    // Test SageMaker connection using singleton instance
    const isHealthy = await sagemakerOptimizer.testConnection()

    return NextResponse.json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      provider: 'sagemaker',
      model: process.env.AI_MODEL_NAME || 'qwen2.5-coder-7b-instruct',
      endpoint: process.env.SAGEMAKER_ENDPOINT_NAME,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('SageMaker health check error:', error)
    
    return NextResponse.json({
      status: 'error',
      message: error instanceof Error ? error.message : 'Health check failed',
      timestamp: new Date().toISOString()
    }, { status: 500 })
  }
}
