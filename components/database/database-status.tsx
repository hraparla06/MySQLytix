'use client'

import { useState } from 'react'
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
