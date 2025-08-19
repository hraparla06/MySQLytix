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

export interface DatabaseConfig {
  profiles: DatabaseProfile[]
  settings: {
    defaultProfile: string
    sessionPersistence: boolean
    connectionTimeout: number
  }
}
