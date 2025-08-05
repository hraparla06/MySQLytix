import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { s3ExportsService } from '@/lib/s3-exports'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth0.getSession()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const exportStatus = await s3ExportsService.getExportStatus(params.id)

    return NextResponse.json({
      success: true,
      data: exportStatus
    })
  } catch (error) {
    console.error('Error getting export status:', error)
    return NextResponse.json(
      { 
        error: 'Failed to get export status',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
