'use client'

import React, { createContext, useContext, useReducer, useEffect } from 'react'
import { DatabaseProfile, DatabaseContextState } from '@/lib/database/types'
import { DatabaseProfileManager } from '@/lib/database/profiles'
import { DEFAULT_DATABASE_PROFILES } from '@/lib/config/database-config'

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
  | { type: 'UPDATE_PROFILE_STATUS'; payload: { profileId: string; status: DatabaseProfile['metadata']['connectionStatus'] } }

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
  }, [])

  const initializeProfiles = async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      
      // Load profiles from configuration
      const profiles = profileManager.getAllProfiles()
      dispatch({ type: 'SET_PROFILES', payload: profiles })
      
      // Load session state or set default
      const savedActiveDb = loadSessionState()
      const defaultProfileId = savedActiveDb || profileManager.getDefaultProfileId()
      
      // Set active profile
      if (profileManager.setActiveProfile(defaultProfileId)) {
        dispatch({ type: 'SET_ACTIVE_DATABASE', payload: defaultProfileId })
        
        // Test connection to active profile
        testConnection(defaultProfileId)
      }
      
      dispatch({ type: 'SET_ERROR', payload: null })
    } catch (error) {
      console.error('Failed to initialize database profiles:', error)
      dispatch({ type: 'SET_ERROR', payload: 'Failed to initialize database profiles' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const loadSessionState = (): string | null => {
    if (typeof window === 'undefined') return null
    
    try {
      const savedActiveDb = sessionStorage.getItem('mysqlyrix-active-database')
      if (savedActiveDb && profileManager.getProfile(savedActiveDb)) {
        return savedActiveDb
      }
    } catch (error) {
      console.warn('Failed to load session state:', error)
    }
    return null
  }

  const saveSessionState = (profileId: string) => {
    if (typeof window === 'undefined') return
    
    try {
      sessionStorage.setItem('mysqlyrix-active-database', profileId)
    } catch (error) {
      console.warn('Failed to save session state:', error)
    }
  }

  const switchDatabase = async (profileId: string): Promise<void> => {
    try {
      const profile = profileManager.getProfile(profileId)
      if (!profile) {
        throw new Error(`Profile not found: ${profileId}`)
      }

      dispatch({ type: 'SET_LOADING', payload: true })
      
      // Make API call to switch database on server side
      const response = await fetch('/api/database/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ profileId }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to switch database')
      }
      
      // Update active profile in manager
      if (!profileManager.setActiveProfile(profileId)) {
        throw new Error('Failed to set active profile')
      }
      
      // Update context state
      dispatch({ type: 'SET_ACTIVE_DATABASE', payload: profileId })
      
      // Save to session storage
      saveSessionState(profileId)
      
      // Update status to connected
      dispatch({ 
        type: 'UPDATE_PROFILE_STATUS', 
        payload: { profileId, status: 'connected' } 
      })
      
      dispatch({ type: 'SET_ERROR', payload: null })
    } catch (error) {
      console.error('Failed to switch database:', error)
      dispatch({ type: 'SET_ERROR', payload: `Failed to switch to ${profileId}` })
      throw error
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const refreshProfiles = async (): Promise<void> => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      
      // Reload profiles from configuration
      const profiles = profileManager.getAllProfiles()
      dispatch({ type: 'SET_PROFILES', payload: profiles })
      
      // Test all connections
      const testPromises = profiles.map(profile => testConnection(profile.id))
      await Promise.allSettled(testPromises)
      
      dispatch({ type: 'SET_ERROR', payload: null })
    } catch (error) {
      console.error('Failed to refresh profiles:', error)
      dispatch({ type: 'SET_ERROR', payload: 'Failed to refresh profiles' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const testConnection = async (profileId: string): Promise<boolean> => {
    try {
      // Make API call to test connection on server side
      const response = await fetch('/api/database/connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ profileId }),
      })
      
      const result = await response.json()
      const status: DatabaseProfile['metadata']['connectionStatus'] = 
        result.connected ? 'connected' : 'error'
      
      dispatch({ 
        type: 'UPDATE_PROFILE_STATUS', 
        payload: { profileId, status } 
      })
      
      return result.connected
    } catch (error) {
      console.error(`Connection test failed for ${profileId}:`, error)
      dispatch({ 
        type: 'UPDATE_PROFILE_STATUS', 
        payload: { profileId, status: 'error' } 
      })
      return false
    }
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
