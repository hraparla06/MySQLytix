import { NextRequest, NextResponse } from 'next/server'
import { aiProvider } from '@/lib/ai/provider'
import { apiCache } from '@/lib/cache'
import { QueryOptimizationRequest } from '@/lib/ai/types'

export async function POST(request: NextRequest) {
  try {
    // Check if AI recommendations are enabled
    if (process.env.ENABLE_AI_RECOMMENDATIONS !== 'true') {
      return NextResponse.json(
        { error: 'AI recommendations are not enabled' },
        { status: 400 }
      )
    }

    const body: QueryOptimizationRequest = await request.json()

    // Validate request body
    if (!body.query || !body.context?.database) {
      return NextResponse.json(
        { error: 'Missing required fields: query and context.database' },
        { status: 400 }
      )
    }

    const provider = process.env.AI_PROVIDER?.toLowerCase() || 'sagemaker'
    console.log('🔍 Processing AI optimization request via', provider, ':', {
      database: body.context.database,
      queryLength: body.query.length,
      explainPlanSize: body.explainPlan?.length || 0
    })

    // Get AI recommendations using provider factory
    const startTime = Date.now()
    const aiResponse = await aiProvider.optimizeQuery({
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
        provider: provider,
        model: provider === 'bedrock' 
          ? process.env.BEDROCK_MODEL_ID || 'claude-sonnet-4'
          : process.env.AI_MODEL_NAME || 'qwen2.5-coder-7b-instruct',
        endpoint: provider === 'bedrock' 
          ? 'global-bedrock-endpoint'
          : process.env.SAGEMAKER_ENDPOINT_NAME,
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
    console.error('AI optimization API error:', error)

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

    const provider = process.env.AI_PROVIDER?.toLowerCase() || 'sagemaker'
    
    // Provider-specific validation
    if (provider === 'bedrock' && !process.env.BEDROCK_MODEL_ID) {
      return NextResponse.json({
        status: 'misconfigured',
        message: 'Bedrock model ID not configured'
      })
    }
    
    if (provider === 'sagemaker' && !process.env.SAGEMAKER_ENDPOINT_NAME) {
      return NextResponse.json({
        status: 'misconfigured',
        message: 'SageMaker endpoint not configured'
      })
    }

    // Test AI provider connection
    const isHealthy = await aiProvider.testConnection()

    return NextResponse.json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      provider: provider,
      model: provider === 'bedrock' 
        ? process.env.BEDROCK_MODEL_ID || 'claude-sonnet-4'
        : process.env.AI_MODEL_NAME || 'qwen2.5-coder-7b-instruct',
      endpoint: provider === 'bedrock' 
        ? 'global-bedrock-endpoint'
        : process.env.SAGEMAKER_ENDPOINT_NAME,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('AI provider health check error:', error)
    
    return NextResponse.json({
      status: 'error',
      message: error instanceof Error ? error.message : 'Health check failed',
      timestamp: new Date().toISOString()
    }, { status: 500 })
  }
}
