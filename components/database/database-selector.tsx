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
import { Badge } from '@/components/ui/badge'
import { useDatabase } from '@/lib/contexts/database-context'
import { cn } from '@/lib/utils'

export function DatabaseSelector() {
  const { 
    activeDatabase, 
    profiles, 
    isLoading, 
    switchDatabase, 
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
      // Show error toast/notification here if needed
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
                  {activeProfile.connection.database}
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
        </SelectTrigger>
        <SelectContent>
          {profiles.map((profile) => (
            <SelectItem key={profile.id} value={profile.id}>
              <div className="flex items-center gap-2 w-full">
                {getStatusIcon(profile.metadata.connectionStatus)}
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{profile.connection.database}</div>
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
