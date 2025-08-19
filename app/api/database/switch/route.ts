import { NextRequest, NextResponse } from 'next/server'
import { DatabaseProfileManager } from '@/lib/database/profiles'

export async function POST(request: NextRequest) {
  try {
    const { profileId } = await request.json()
    
    if (!profileId) {
      return NextResponse.json(
        { success: false, error: 'Profile ID is required' },
        { status: 400 }
      )
    }

    const profileManager = DatabaseProfileManager.getInstance()
    
    // Validate profile exists
    const profile = profileManager.getProfile(profileId)
    if (!profile) {
      return NextResponse.json(
        { success: false, error: 'Profile not found' },
        { status: 404 }
      )
    }

    // Switch active profile
    const success = profileManager.setActiveProfile(profileId)
    if (!success) {
      return NextResponse.json(
        { success: false, error: 'Failed to switch profile' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        activeProfile: profileId,
        connectionStatus: 'connected'
      }
    })
  } catch (error) {
    console.error('Database switch error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to switch database' },
      { status: 500 }
    )
  }
}
