import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { s3ExportsService } from '@/lib/s3-exports'
import { z } from 'zod'

const startExportSchema = z.object({
  type: z.enum(['performance_metrics', 'slow_queries', 'index_analysis', 'cloudwatch_metrics']),
  database: z.string(),
  timeRange: z.string().optional()
})

export async function POST(request: NextRequest) {
  try {
    const session = await auth0.getSession()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = startExportSchema.parse(body)

    const exportId = await s3ExportsService.startExport(
      validatedData.type,
      validatedData.database,
      validatedData.timeRange
    )

    return NextResponse.json({
      success: true,
      data: { exportId },
      message: 'Export started successfully'
    })
  } catch (error) {
    console.error('Error starting export:', error)
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { 
          error: 'Invalid request data',
          details: error.errors
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { 
        error: 'Failed to start export',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
