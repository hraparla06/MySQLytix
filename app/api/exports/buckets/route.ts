import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { s3ExportsService } from '@/lib/s3-exports'

export async function GET(request: NextRequest) {
  try {
    const session = await auth0.getSession()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const bucketInfo = await s3ExportsService.getBucketInfo()

    return NextResponse.json({
      success: true,
      data: bucketInfo,
      metadata: {
        timestamp: new Date().toISOString()
      }
    })
  } catch (error) {
    console.error('Error getting bucket info:', error)
    return NextResponse.json(
      { 
        error: 'Failed to get bucket info',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
