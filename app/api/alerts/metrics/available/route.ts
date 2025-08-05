// app/api/alerts/metrics/available/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { AVAILABLE_METRICS } from '@/lib/cloudwatch-alarms'

export async function GET(request: NextRequest) {
  try {
    const session = await auth0.getSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      data: AVAILABLE_METRICS,
      metadata: {
        count: AVAILABLE_METRICS.length,
        timestamp: new Date().toISOString()
      }
    })

  } catch (error) {
    console.error('Failed to fetch available metrics:', error)
    return NextResponse.json(
      { 
        error: 'Failed to fetch available metrics',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    )
  }
}
