// app/api/alerts/cloudwatch/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { auth0 } from '@/lib/auth0'
import { cloudWatchAlarmsService, CreateAlarmParams } from '@/lib/cloudwatch-alarms'

export async function GET(request: NextRequest) {
  try {
    const session = await auth0.getSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const alarms = await cloudWatchAlarmsService.listAlarms()
    
    return NextResponse.json({
      success: true,
      data: alarms,
      metadata: {
        count: alarms.length,
        timestamp: new Date().toISOString()
      }
    })

  } catch (error) {
    console.error('Failed to fetch CloudWatch alarms:', error)
    return NextResponse.json(
      { 
        error: 'Failed to fetch alarms',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth0.getSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json()
    const { alarmName, metricName, threshold, comparisonOperator, description } = body

    // Validate required fields
    if (!alarmName || !metricName || threshold === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields: alarmName, metricName, threshold' },
        { status: 400 }
      )
    }

    const createParams: CreateAlarmParams = {
      alarmName,
      metricName,
      threshold: parseFloat(threshold),
      comparisonOperator,
      description
    }

    const success = await cloudWatchAlarmsService.createAlarm(createParams)
    
    if (success) {
      return NextResponse.json({
        success: true,
        message: `Alarm '${alarmName}' created successfully`,
        alarmName: `MySQL-Aurora-${alarmName}`
      })
    } else {
      return NextResponse.json(
        { error: 'Failed to create alarm' },
        { status: 500 }
      )
    }

  } catch (error) {
    console.error('Failed to create CloudWatch alarm:', error)
    return NextResponse.json(
      { 
        error: 'Failed to create alarm',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth0.getSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url)
    const alarmName = searchParams.get('alarmName')

    if (!alarmName) {
      return NextResponse.json(
        { error: 'Missing required parameter: alarmName' },
        { status: 400 }
      )
    }

    const success = await cloudWatchAlarmsService.deleteAlarm(alarmName)
    
    if (success) {
      return NextResponse.json({
        success: true,
        message: `Alarm '${alarmName}' deleted successfully`
      })
    } else {
      return NextResponse.json(
        { error: 'Failed to delete alarm' },
        { status: 500 }
      )
    }

  } catch (error) {
    console.error('Failed to delete CloudWatch alarm:', error)
    return NextResponse.json(
      { 
        error: 'Failed to delete alarm',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, 
      { status: 500 }
    )
  }
}
