import { NextRequest, NextResponse } from 'next/server'
import { DatabaseProfileManager } from '@/lib/database/database-profile-manager'
import { DatabaseProfile } from '@/lib/database/types'

const profileManager = new DatabaseProfileManager()

export async function GET() {
  try {
    const profiles = await profileManager.getAllProfiles()
    return NextResponse.json(profiles)
  } catch (error) {
    console.error('Failed to get database profiles:', error)
    return NextResponse.json(
      { error: 'Failed to get database profiles' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const profileData: Omit<DatabaseProfile, 'id' | 'metadata'> = await request.json()
    
    // Validate required fields
    if (!profileData.name || !profileData.connection) {
      return NextResponse.json(
        { error: 'Missing required fields: name and connection' },
        { status: 400 }
      )
    }

    const profile = await profileManager.createProfile(profileData)
    return NextResponse.json(profile, { status: 201 })
  } catch (error) {
    console.error('Failed to create database profile:', error)
    return NextResponse.json(
      { error: 'Failed to create database profile' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const profile: DatabaseProfile = await request.json()
    
    if (!profile.id) {
      return NextResponse.json(
        { error: 'Profile ID is required for updates' },
        { status: 400 }
      )
    }

    const updatedProfile = await profileManager.updateProfile(profile.id, profile)
    return NextResponse.json(updatedProfile)
  } catch (error) {
    console.error('Failed to update database profile:', error)
    return NextResponse.json(
      { error: 'Failed to update database profile' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const profileId = searchParams.get('id')
    
    if (!profileId) {
      return NextResponse.json(
        { error: 'Profile ID is required' },
        { status: 400 }
      )
    }

    await profileManager.deleteProfile(profileId)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete database profile:', error)
    return NextResponse.json(
      { error: 'Failed to delete database profile' },
      { status: 500 }
    )
  }
}
