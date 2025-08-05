import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { s3ExportsService } from '@/lib/s3-exports'

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth0.getSession()
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await s3ExportsService.deleteExport(params.id)

    return NextResponse.json({
      success: true,
      message: 'Export deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting export:', error)
    return NextResponse.json(
      { 
        error: 'Failed to delete export',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
