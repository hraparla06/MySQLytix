import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { s3ExportsService } from '@/lib/s3-exports'

export async function GET(request: NextRequest) {
  try {
    const session = await auth0.getSession()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const exports = await s3ExportsService.listExports()

    return NextResponse.json({
      success: true,
      data: exports,
      metadata: {
        count: exports.length,
        timestamp: new Date().toISOString(),
        user: session.user.email
      }
    })
  } catch (error) {
    console.error('Error listing exports:', error)
    return NextResponse.json(
      { 
        error: 'Failed to list exports',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
