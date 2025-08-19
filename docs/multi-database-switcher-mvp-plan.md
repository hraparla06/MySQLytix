# MySQLytix Multi-Database Switcher MVP Plan

## 📋 Overview

This document outlines the MVP implementation plan for adding multi-database monitoring capabilities to MySQLytix. The goal is to enable users to switch between different database environments (sandbox, development, production) through a UI selector without requiring application restarts.

## 🎯 MVP Goals

### Primary Objectives
- **Database Switching**: Allow users to switch between pre-configured database profiles via UI
- **Context Preservation**: All monitoring features (queries, indexes, CloudWatch metrics) switch together
- **Session Management**: Remember selected database during user session
- **SSM Tunnel Compatibility**: Work with existing SSM tunnel setup
- **Minimal Disruption**: Leverage existing architecture with minimal breaking changes

### MVP Scope (What's Included)
- ✅ Database profile configuration system
- ✅ UI database selector (top-right, left of user icon)
- ✅ React context for database state management
- ✅ Enhanced MySQL connection management
- ✅ Database-aware API routes
- ✅ Visual database status indicators
- ✅ Session persistence

### Out of Scope for MVP
- ❌ Automated SSM tunnel management
- ❌ Simultaneous multi-database monitoring
- ❌ Database discovery/auto-configuration
- ❌ Real-time tunnel status monitoring
- ❌ Database health monitoring beyond connection status

## 🏗️ Architecture Overview

```
┌─────────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Database Selector │────│ Database Context │────│ Connection Pool │
│   (UI Component)    │    │   (React State)  │    │   (Enhanced)    │
└─────────────────────┘    └──────────────────┘    └─────────────────┘
           │                          │                        │
           │                          │                        │
           ▼                          ▼                        ▼
┌─────────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│    Database         │    │   API Routes     │    │   SSM Tunnels   │
│    Profiles         │────│  (Enhanced)      │────│   (Manual)      │
│  (Configuration)    │    │                  │    │                 │
└─────────────────────┘    └──────────────────┘    └─────────────────┘
```

## 📁 File Structure Changes

```
lib/
├── database/
│   ├── profiles.ts              # Database profile management
│   ├── connection-manager.ts    # Enhanced connection handling
│   └── types.ts                 # Database-related types
├── contexts/
│   └── database-context.tsx     # React context for active database
└── utils/
    └── database-helpers.ts      # Helper functions

components/
├── database/
│   ├── database-selector.tsx    # Main database picker component
│   ├── database-status.tsx      # Connection status indicator
│   └── database-badge.tsx       # Environment badge
└── layout/
    └── header.tsx               # Enhanced header with database selector

app/api/
├── database/
│   ├── profiles/route.ts        # Get available database profiles
│   ├── switch/route.ts          # Switch active database
│   └── status/route.ts          # Check database connection status
└── (existing routes enhanced with database context)

config/
└── database-profiles.json       # Database configuration file

docs/
└── multi-database-switcher-mvp-plan.md  # This file
```

## 🔧 Technical Implementation Plan

### Phase 1: Core Infrastructure (Day 1-2)

#### 1.1 Database Profile System

**File**: `lib/database/types.ts`
```typescript
export interface DatabaseProfile {
  id: string
  name: string
  displayName: string
  environment: 'sandbox' | 'development' | 'staging' | 'production'
  connection: {
    host: string
    port: number
    database: string
    user: string
    password: string
  }
  aws: {
    region: string
    profile: string
    rdsIdentifier: string
  }
  ssmTunnel: {
    remoteHost: string
    remotePort: number
    localPort: number
    awsProfile: string
    scriptPath: string
  }
  metadata: {
    description?: string
    lastConnected?: string
    isActive: boolean
    connectionStatus: 'connected' | 'disconnected' | 'error' | 'unknown'
  }
}

export interface DatabaseContextState {
  activeDatabase: string | null
  profiles: DatabaseProfile[]
  isLoading: boolean
  error: string | null
}
```

**File**: `config/database-profiles.json`
```json
{
  "profiles": [
    {
      "id": "sandbox",
      "name": "sandbox",
      "displayName": "Sandbox Environment",
      "environment": "sandbox",
      "connection": {
        "host": "localhost",
        "port": 9499,
        "database": "dbraparla",
        "user": "root",
        "password": "XbFvojrg85cnZl4nSEAW"
      },
      "aws": {
        "region": "us-east-2",
        "profile": "dosandbox",
        "rdsIdentifier": "rds-sandbox-000000-hariapp"
      },
      "ssmTunnel": {
        "remoteHost": "rds-sandbox-000000-hariapp.cluster-chzicvln3lbc.us-east-2.rds.amazonaws.com",
        "remotePort": 3306,
        "localPort": 9499,
        "awsProfile": "dosandbox",
        "scriptPath": "./scripts/ssm-connect.ps1"
      },
      "metadata": {
        "description": "Sandbox database for testing and development",
        "isActive": true,
        "connectionStatus": "unknown"
      }
    }
  ],
  "settings": {
    "defaultProfile": "sandbox",
    "sessionPersistence": true,
    "connectionTimeout": 30000
  }
}
```

#### 1.2 Database Profile Management

**File**: `lib/database/profiles.ts`
```typescript
import { DatabaseProfile } from './types'
import profilesConfig from '@/config/database-profiles.json'

export class DatabaseProfileManager {
  private static instance: DatabaseProfileManager
  private profiles: Map<string, DatabaseProfile>

  static getInstance(): DatabaseProfileManager {
    if (!DatabaseProfileManager.instance) {
      DatabaseProfileManager.instance = new DatabaseProfileManager()
    }
    return DatabaseProfileManager.instance
  }

  constructor() {
    this.profiles = new Map()
    this.loadProfiles()
  }

  private loadProfiles(): void {
    // Load profiles from config file
    // Validate profile structure
    // Initialize connection status
  }

  getProfile(id: string): DatabaseProfile | null {
    return this.profiles.get(id) || null
  }

  getAllProfiles(): DatabaseProfile[] {
    return Array.from(this.profiles.values())
  }

  getActiveProfile(): DatabaseProfile | null {
    return Array.from(this.profiles.values()).find(p => p.metadata.isActive) || null
  }

  setActiveProfile(id: string): boolean {
    // Deactivate current profile
    // Activate new profile
    // Update connection status
    // Return success status
  }

  validateProfile(profile: DatabaseProfile): boolean {
    // Validate profile structure
    // Check required fields
    // Validate connection parameters
  }
}
```

#### 1.3 Enhanced Connection Manager

**File**: `lib/database/connection-manager.ts`
```typescript
import mysql from 'mysql2/promise'
import { DatabaseProfile } from './types'
import { DatabaseProfileManager } from './profiles'

export class DatabaseConnectionManager {
  private static instance: DatabaseConnectionManager
  private connections: Map<string, mysql.Connection>
  private profileManager: DatabaseProfileManager

  static getInstance(): DatabaseConnectionManager {
    if (!DatabaseConnectionManager.instance) {
      DatabaseConnectionManager.instance = new DatabaseConnectionManager()
    }
    return DatabaseConnectionManager.instance
  }

  constructor() {
    this.connections = new Map()
    this.profileManager = DatabaseProfileManager.getInstance()
  }

  async getConnection(profileId?: string): Promise<mysql.Connection> {
    const profile = profileId 
      ? this.profileManager.getProfile(profileId)
      : this.profileManager.getActiveProfile()

    if (!profile) {
      throw new Error(`Database profile not found: ${profileId}`)
    }

    if (!this.connections.has(profile.id)) {
      const connection = await this.createConnection(profile)
      this.connections.set(profile.id, connection)
    }

    return this.connections.get(profile.id)!
  }

  private async createConnection(profile: DatabaseProfile): Promise<mysql.Connection> {
    // Create MySQL connection using profile configuration
    // Handle SSL settings
    // Set connection timeout
    // Test connection
  }

  async testConnection(profileId: string): Promise<boolean> {
    // Test database connection
    // Update profile connection status
    // Return connection result
  }

  async closeConnection(profileId: string): Promise<void> {
    // Close specific connection
    // Remove from connections map
    // Update profile status
  }

  async closeAllConnections(): Promise<void> {
    // Close all connections
    // Clear connections map
    // Update all profile statuses
  }
}
```

### Phase 2: React Context & State Management (Day 2-3)

#### 2.1 Database Context Provider

**File**: `lib/contexts/database-context.tsx`
```typescript
'use client'

import React, { createContext, useContext, useReducer, useEffect } from 'react'
import { DatabaseProfile, DatabaseContextState } from '@/lib/database/types'
import { DatabaseProfileManager } from '@/lib/database/profiles'

interface DatabaseContextValue extends DatabaseContextState {
  switchDatabase: (profileId: string) => Promise<void>
  refreshProfiles: () => Promise<void>
  testConnection: (profileId: string) => Promise<boolean>
  getActiveProfile: () => DatabaseProfile | null
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null)

type DatabaseAction = 
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_PROFILES'; payload: DatabaseProfile[] }
  | { type: 'SET_ACTIVE_DATABASE'; payload: string }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'UPDATE_PROFILE_STATUS'; payload: { profileId: string; status: string } }

function databaseReducer(state: DatabaseContextState, action: DatabaseAction): DatabaseContextState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload }
    case 'SET_PROFILES':
      return { ...state, profiles: action.payload, isLoading: false }
    case 'SET_ACTIVE_DATABASE':
      return { ...state, activeDatabase: action.payload }
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false }
    case 'UPDATE_PROFILE_STATUS':
      return {
        ...state,
        profiles: state.profiles.map(p => 
          p.id === action.payload.profileId 
            ? { ...p, metadata: { ...p.metadata, connectionStatus: action.payload.status } }
            : p
        )
      }
    default:
      return state
  }
}

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(databaseReducer, {
    activeDatabase: null,
    profiles: [],
    isLoading: true,
    error: null
  })

  const profileManager = DatabaseProfileManager.getInstance()

  useEffect(() => {
    initializeProfiles()
    loadSessionState()
  }, [])

  const initializeProfiles = async () => {
    // Load profiles from configuration
    // Set default active profile
    // Test connections
    // Update state
  }

  const loadSessionState = () => {
    // Load active database from sessionStorage
    // Validate profile still exists
    // Set active database
  }

  const switchDatabase = async (profileId: string): Promise<void> => {
    // Validate profile exists
    // Update active profile in manager
    // Save to session storage
    // Update context state
    // Test new connection
  }

  const refreshProfiles = async (): Promise<void> => {
    // Reload profiles from configuration
    // Test all connections
    // Update context state
  }

  const testConnection = async (profileId: string): Promise<boolean> => {
    // Test specific database connection
    // Update profile status
    // Return result
  }

  const getActiveProfile = (): DatabaseProfile | null => {
    return state.profiles.find(p => p.id === state.activeDatabase) || null
  }

  const value: DatabaseContextValue = {
    ...state,
    switchDatabase,
    refreshProfiles,
    testConnection,
    getActiveProfile
  }

  return (
    <DatabaseContext.Provider value={value}>
      {children}
    </DatabaseContext.Provider>
  )
}

export function useDatabase(): DatabaseContextValue {
  const context = useContext(DatabaseContext)
  if (!context) {
    throw new Error('useDatabase must be used within a DatabaseProvider')
  }
  return context
}
```

### Phase 3: UI Components (Day 3-4)

#### 3.1 Database Selector Component

**File**: `components/database/database-selector.tsx`
```typescript
'use client'

import { useState } from 'react'
import { Check, Database, ChevronDown, Wifi, WifiOff, AlertCircle } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useDatabase } from '@/lib/contexts/database-context'
import { cn } from '@/lib/utils'

export function DatabaseSelector() {
  const { 
    activeDatabase, 
    profiles, 
    isLoading, 
    switchDatabase, 
    testConnection,
    getActiveProfile 
  } = useDatabase()
  
  const [isConnecting, setIsConnecting] = useState(false)

  const handleDatabaseSwitch = async (profileId: string) => {
    if (profileId === activeDatabase) return
    
    setIsConnecting(true)
    try {
      await switchDatabase(profileId)
    } catch (error) {
      console.error('Failed to switch database:', error)
      // Show error toast
    } finally {
      setIsConnecting(false)
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected':
        return <Wifi className="h-3 w-3 text-green-500" />
      case 'error':
        return <AlertCircle className="h-3 w-3 text-red-500" />
      default:
        return <WifiOff className="h-3 w-3 text-gray-400" />
    }
  }

  const getEnvironmentColor = (environment: string) => {
    switch (environment) {
      case 'production':
        return 'bg-red-100 text-red-800 border-red-200'
      case 'staging':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'development':
        return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'sandbox':
        return 'bg-green-100 text-green-800 border-green-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const activeProfile = getActiveProfile()

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 text-sm text-gray-500">
        <Database className="h-4 w-4 animate-pulse" />
        Loading...
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        value={activeDatabase || undefined}
        onValueChange={handleDatabaseSwitch}
        disabled={isConnecting}
      >
        <SelectTrigger className="w-[280px] h-9">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4" />
            {activeProfile ? (
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {getStatusIcon(activeProfile.metadata.connectionStatus)}
                <span className="truncate font-medium">
                  {activeProfile.displayName}
                </span>
                <Badge 
                  variant="outline" 
                  className={cn("text-xs px-1.5 py-0", getEnvironmentColor(activeProfile.environment))}
                >
                  {activeProfile.environment}
                </Badge>
              </div>
            ) : (
              <span className="text-gray-500">Select Database</span>
            )}
          </div>
          <ChevronDown className="h-4 w-4 opacity-50" />
        </SelectTrigger>
        <SelectContent>
          {profiles.map((profile) => (
            <SelectItem key={profile.id} value={profile.id}>
              <div className="flex items-center gap-2 w-full">
                {getStatusIcon(profile.metadata.connectionStatus)}
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{profile.displayName}</div>
                  <div className="text-xs text-gray-500 truncate">
                    {profile.connection.host}:{profile.connection.port}
                  </div>
                </div>
                <Badge 
                  variant="outline"
                  className={cn("text-xs", getEnvironmentColor(profile.environment))}
                >
                  {profile.environment}
                </Badge>
                {profile.id === activeDatabase && (
                  <Check className="h-4 w-4 text-blue-600" />
                )}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      
      {isConnecting && (
        <div className="text-xs text-gray-500">
          Connecting...
        </div>
      )}
    </div>
  )
}
```

#### 3.2 Database Status Component

**File**: `components/database/database-status.tsx`
```typescript
'use client'

import { useEffect, useState } from 'react'
import { Wifi, WifiOff, AlertCircle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDatabase } from '@/lib/contexts/database-context'
import { cn } from '@/lib/utils'

export function DatabaseStatus({ className }: { className?: string }) {
  const { getActiveProfile, testConnection } = useDatabase()
  const [isRefreshing, setIsRefreshing] = useState(false)
  
  const activeProfile = getActiveProfile()

  const handleRefresh = async () => {
    if (!activeProfile || isRefreshing) return
    
    setIsRefreshing(true)
    try {
      await testConnection(activeProfile.id)
    } catch (error) {
      console.error('Failed to test connection:', error)
    } finally {
      setIsRefreshing(false)
    }
  }

  if (!activeProfile) {
    return (
      <div className={cn("flex items-center gap-2 text-sm text-gray-500", className)}>
        <WifiOff className="h-4 w-4" />
        No database selected
      </div>
    )
  }

  const getStatusDisplay = () => {
    switch (activeProfile.metadata.connectionStatus) {
      case 'connected':
        return {
          icon: <Wifi className="h-4 w-4 text-green-500" />,
          text: 'Connected',
          textColor: 'text-green-700'
        }
      case 'error':
        return {
          icon: <AlertCircle className="h-4 w-4 text-red-500" />,
          text: 'Connection Error',
          textColor: 'text-red-700'
        }
      case 'disconnected':
        return {
          icon: <WifiOff className="h-4 w-4 text-gray-400" />,
          text: 'Disconnected',
          textColor: 'text-gray-600'
        }
      default:
        return {
          icon: <WifiOff className="h-4 w-4 text-gray-400" />,
          text: 'Unknown',
          textColor: 'text-gray-600'
        }
    }
  }

  const status = getStatusDisplay()

  return (
    <div className={cn("flex items-center gap-2 text-sm", className)}>
      {status.icon}
      <span className={cn("font-medium", status.textColor)}>
        {status.text}
      </span>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleRefresh}
        disabled={isRefreshing}
        className="h-6 w-6 p-0"
      >
        <RotateCw className={cn("h-3 w-3", isRefreshing && "animate-spin")} />
      </Button>
    </div>
  )
}
```

#### 3.3 Enhanced App Sidebar Integration

**File**: `components/app-sidebar.tsx` (modifications)
```typescript
// Add database selector to the header section
import { DatabaseSelector } from './database/database-selector'
import { DatabaseStatus } from './database/database-status'

export function AppSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-2">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-9 w-9 flex items-center justify-center">
            <img 
              src="/rocket-companies-logo.svg" 
              alt="Rocket Companies Logo" 
              className="h-8 w-8"
            />
          </div>
          <span className="text-lg font-semibold tracking-tight">MySQLytix</span>
        </div>
        
        {/* Database Context Section */}
        <div className="border-t pt-3 space-y-2">
          <DatabaseSelector />
          <DatabaseStatus />
        </div>
      </SidebarHeader>
      
      {/* Rest of sidebar content */}
    </Sidebar>
  )
}
```

### Phase 4: API Integration (Day 4-5)

#### 4.1 Database Profile API Routes

**File**: `app/api/database/profiles/route.ts`
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { DatabaseProfileManager } from '@/lib/database/profiles'
import { auth0 } from '@/lib/auth0'

export async function GET(request: NextRequest) {
  try {
    const session = await auth0.getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const profileManager = DatabaseProfileManager.getInstance()
    const profiles = profileManager.getAllProfiles()
    
    // Remove sensitive information like passwords
    const sanitizedProfiles = profiles.map(profile => ({
      ...profile,
      connection: {
        ...profile.connection,
        password: '***' // Hide password in API response
      }
    }))

    return NextResponse.json({
      success: true,
      data: sanitizedProfiles
    })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch profiles' },
      { status: 500 }
    )
  }
}
```

**File**: `app/api/database/switch/route.ts`
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { DatabaseProfileManager } from '@/lib/database/profiles'
import { DatabaseConnectionManager } from '@/lib/database/connection-manager'
import { auth0 } from '@/lib/auth0'

export async function POST(request: NextRequest) {
  try {
    const session = await auth0.getSession()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { profileId } = await request.json()
    
    if (!profileId) {
      return NextResponse.json(
        { success: false, error: 'Profile ID is required' },
        { status: 400 }
      )
    }

    const profileManager = DatabaseProfileManager.getInstance()
    const connectionManager = DatabaseConnectionManager.getInstance()
    
    // Validate profile exists
    const profile = profileManager.getProfile(profileId)
    if (!profile) {
      return NextResponse.json(
        { success: false, error: 'Profile not found' },
        { status: 404 }
      )
    }

    // Test connection
    const isConnected = await connectionManager.testConnection(profileId)
    if (!isConnected) {
      return NextResponse.json(
        { success: false, error: 'Failed to connect to database' },
        { status: 500 }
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
    return NextResponse.json(
      { success: false, error: 'Failed to switch database' },
      { status: 500 }
    )
  }
}
```

#### 4.2 Enhanced Existing API Routes

**File**: `app/api/metrics/cloudwatch/route.ts` (modifications)
```typescript
// Add database context awareness
import { DatabaseProfileManager } from '@/lib/database/profiles'

export async function GET(request: NextRequest) {
  try {
    // ... existing auth code ...

    // Get active database profile
    const profileManager = DatabaseProfileManager.getInstance()
    const activeProfile = profileManager.getActiveProfile()
    
    if (!activeProfile) {
      return NextResponse.json(
        { error: 'No active database profile' },
        { status: 400 }
      )
    }

    // Use profile-specific configuration
    const instanceId = activeProfile.aws.rdsIdentifier
    const region = activeProfile.aws.region
    const awsProfile = activeProfile.aws.profile

    // Initialize CloudWatch client with profile-specific credentials
    const cloudwatchClient = new CloudWatchClient({
      region: region,
      credentials: fromIni({ profile: awsProfile })
    })

    // ... rest of existing implementation using profile-specific values ...
  } catch (error) {
    // ... error handling ...
  }
}
```

### Phase 5: Integration & Testing (Day 5-6)

#### 5.1 Application Integration

**File**: `app/layout.tsx` (modifications)
```typescript
import { DatabaseProvider } from '@/lib/contexts/database-context'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <UserProvider>
          <DatabaseProvider>
            <SidebarProvider>
              <div className="flex h-screen">
                <AppSidebar />
                <main className="flex-1 overflow-auto">
                  {children}
                </main>
              </div>
            </SidebarProvider>
          </DatabaseProvider>
        </UserProvider>
      </body>
    </html>
  )
}
```

#### 5.2 Enhanced Hook Updates

**File**: `hooks/use-metrics.ts` (modifications)
```typescript
import { useDatabase } from '@/lib/contexts/database-context'

export function useCloudWatchMetrics(hours = 24) {
  const { activeDatabase, getActiveProfile } = useDatabase()
  
  return useQuery<{ data: CloudWatchMetric[]; metadata: any }>({
    queryKey: ["cloudwatch-metrics", activeDatabase, hours],
    queryFn: async () => {
      const response = await fetch(`/api/metrics/cloudwatch?hours=${hours}`)
      if (!response.ok) {
        throw new Error("Failed to fetch CloudWatch metrics")
      }
      return response.json()
    },
    enabled: !!activeDatabase, // Only run when database is selected
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000 // 5 minutes
  })
}

export function useSlowQueries(maxQueries = 20) {
  const { activeDatabase } = useDatabase()
  
  return useQuery<{ data: SlowQuery[]; metadata: any; message?: string }>({
    queryKey: ["slow-queries", activeDatabase, maxQueries],
    queryFn: async () => {
      const response = await fetch("/api/debug/slow-queries-simple")
      if (!response.ok) {
        throw new Error("Failed to fetch slow queries")
      }
      return response.json()
    },
    enabled: !!activeDatabase,
    refetchInterval: 30000, // Refresh every 30 seconds
    staleTime: 15000
  })
}
```

## 🧪 Testing Strategy

### Unit Tests
- Database profile validation
- Connection manager functionality
- Database context state management
- Component rendering with different states

### Integration Tests
- Database switching workflow
- API route functionality with different profiles
- Session persistence
- Error handling scenarios

### Manual Testing Checklist
- [ ] Load application with default database profile
- [ ] Switch between different database environments
- [ ] Verify all monitoring features work with each database
- [ ] Test session persistence (refresh browser)
- [ ] Test connection error scenarios
- [ ] Verify CloudWatch metrics switch with database
- [ ] Test slow queries data for different databases
- [ ] Test index analysis for different databases

## 📋 Environment Setup Instructions

### 1. Database Profile Configuration

Create `config/database-profiles.json` with your database environments:

```json
{
  "profiles": [
    {
      "id": "sandbox",
      "name": "sandbox", 
      "displayName": "Sandbox Environment",
      "environment": "sandbox",
      "connection": {
        "host": "localhost",
        "port": 9499,
        "database": "dbraparla",
        "user": "root",
        "password": "your-password"
      },
      "aws": {
        "region": "us-east-2",
        "profile": "dosandbox",
        "rdsIdentifier": "rds-sandbox-000000-hariapp"
      },
      "ssmTunnel": {
        "remoteHost": "rds-sandbox-000000-hariapp.cluster-chzicvln3lbc.us-east-2.rds.amazonaws.com",
        "remotePort": 3306,
        "localPort": 9499,
        "awsProfile": "dosandbox",
        "scriptPath": "./scripts/ssm-connect.ps1"
      },
      "metadata": {
        "description": "Sandbox database for testing",
        "isActive": true,
        "connectionStatus": "unknown"
      }
    }
  ],
  "settings": {
    "defaultProfile": "sandbox",
    "sessionPersistence": true,
    "connectionTimeout": 30000
  }
}
```

### 2. SSM Tunnel Setup

For each database environment, you'll need to run separate SSM tunnels:

```powershell
# Sandbox (port 9499)
./ssm-connect.ps1 -remoteHost 'rds-sandbox-000000-hariapp.cluster-chzicvln3lbc.us-east-2.rds.amazonaws.com' -remotePort 3306 -localPort 9499 -awsprofile dosandbox

# Development (port 9500) 
./ssm-connect.ps1 -remoteHost 'rds-dev-cluster.cluster-abc123.us-east-2.rds.amazonaws.com' -remotePort 3306 -localPort 9500 -awsprofile dodev

# Production (port 9501)
./ssm-connect.ps1 -remoteHost 'rds-prod-cluster.cluster-def456.us-east-2.rds.amazonaws.com' -remotePort 3306 -localPort 9501 -awsprofile doproduction
```

### 3. Environment Variables

Update `.env.local` to support multiple profiles:

```env
# Database Configuration (these will be overridden by active profile)
DB_HOST=localhost
DB_PORT=9499
DB_USER=root
DB_PASSWORD=default-password
DB_NAME=default-database

# AWS Configuration
AWS_REGION=us-east-2
AWS_PROFILE=default

# Feature Flags
ENABLE_MULTI_DATABASE=true
DATABASE_PROFILES_PATH=./config/database-profiles.json

# Session Configuration
SESSION_PERSISTENCE=true
CONNECTION_TIMEOUT=30000
```

## 🚀 Deployment Considerations

### Development Environment
- Multiple SSM tunnels must be active
- Database profiles configuration file must be present
- AWS CLI profiles must be configured for each environment

### Production Environment
- Consider security implications of storing database credentials
- Implement proper secret management
- Consider database connection pooling for multiple profiles
- Monitor connection limits across all databases

## 🔄 Future Enhancements (Post-MVP)

### Automatic SSM Tunnel Management
- Detect tunnel status
- Auto-start/stop tunnels as needed
- Handle tunnel failures gracefully

### Simultaneous Multi-Database Monitoring
- Show metrics from multiple databases in one view
- Compare performance across environments
- Cross-database query analysis

### Database Discovery
- Auto-detect available RDS instances
- Generate profile configurations automatically
- Integration with AWS Organizations

### Advanced Connection Management
- Connection pooling optimization
- Health monitoring
- Automatic failover

### Enhanced Security
- Encrypted credential storage
- Role-based database access
- Audit logging for database switches

## 📊 Success Metrics

### MVP Success Criteria
- [ ] Users can switch between databases without app restart
- [ ] All monitoring features work with selected database
- [ ] Database selection persists across browser sessions
- [ ] Connection status is visible and accurate
- [ ] No data leakage between database environments
- [ ] Performance impact < 100ms for database switches

### User Experience Goals
- Database switching feels instant
- Clear visual feedback for active database
- Obvious connection status indicators
- Intuitive database selection interface
- Error states are handled gracefully

## 📝 Implementation Timeline

### Day 1: Core Infrastructure
- ✅ Database profile system
- ✅ Configuration file structure
- ✅ Basic profile management

### Day 2: Enhanced Connection Management
- ✅ Connection manager updates
- ✅ Profile-aware connections
- ✅ Connection testing functionality

### Day 3: React Context & State
- ✅ Database context provider
- ✅ State management setup
- ✅ Session persistence

### Day 4: UI Components
- ✅ Database selector component
- ✅ Status indicators
- ✅ Sidebar integration

### Day 5: API Integration
- ✅ Database-aware API routes
- ✅ Profile switching endpoint
- ✅ Enhanced existing endpoints

### Day 6: Testing & Polish
- ✅ Integration testing
- ✅ Bug fixes
- ✅ Documentation updates
- ✅ Performance optimization

## 📋 Risk Mitigation

### Connection Management Risks
- **Risk**: Connection pool exhaustion
- **Mitigation**: Implement connection limits and cleanup

### Data Security Risks
- **Risk**: Credential exposure in configuration
- **Mitigation**: Use environment variables for sensitive data

### Performance Risks
- **Risk**: Slow database switching
- **Mitigation**: Connection caching and background connection testing

### User Experience Risks
- **Risk**: Confusion about active database
- **Mitigation**: Clear visual indicators and confirmation dialogs

## 🎯 Definition of Done

The MVP is complete when:
- [ ] All components are implemented and tested
- [ ] Database switching works reliably
- [ ] All monitoring features respect active database
- [ ] Documentation is updated
- [ ] Code is reviewed and approved
- [ ] Manual testing passes all scenarios
- [ ] Performance requirements are met
- [ ] Security review is completed

---

*This document serves as the single source of truth for the Multi-Database Switcher MVP implementation. All implementation decisions should refer back to this plan to ensure consistency and completeness.*
