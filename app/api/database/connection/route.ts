import { NextRequest, NextResponse } from 'next/server'
import { DatabaseConnectionManager } from '@/lib/database/connection-manager'

const connectionManager = DatabaseConnectionManager.getInstance()

export async function POST(request: NextRequest) {
  try {
    const { profileId } = await request.json()
    
    if (!profileId) {
      return NextResponse.json(
        { error: 'Profile ID is required' },
        { status: 400 }
      )
    }

    const isConnected = await connectionManager.testConnection(profileId)
    
    return NextResponse.json({ 
      profileId, 
      connected: isConnected,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Connection test failed:', error)
    return NextResponse.json(
      { 
        error: 'Connection test failed',
        connected: false,
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const profileId = searchParams.get('profileId')
    
    if (!profileId) {
      return NextResponse.json(
        { error: 'Profile ID is required' },
        { status: 400 }
      )
    }

    await connectionManager.disconnect(profileId)
    
    return NextResponse.json({ 
      success: true,
      profileId,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Failed to disconnect:', error)
    return NextResponse.json(
      { error: 'Failed to disconnect from database' },
      { status: 500 }
    )
  }
}
