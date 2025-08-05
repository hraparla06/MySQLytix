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

    const downloadUrl = await s3ExportsService.generateDownloadUrl(params.id)

    return NextResponse.json({
      success: true,
      downloadUrl
    })
  } catch (error) {
    console.error('Error generating download URL:', error)
    return NextResponse.json(
      { 
        error: 'Failed to generate download URL',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
