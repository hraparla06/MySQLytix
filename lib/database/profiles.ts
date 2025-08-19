import { DatabaseProfile, DatabaseConfig } from './types'
import { logger } from '@/lib/logger'

export class DatabaseProfileManager {
  private static instance: DatabaseProfileManager
  private profiles: Map<string, DatabaseProfile>
  private config: DatabaseConfig | null = null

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

  private async loadProfiles(): Promise<void> {
    try {
      // In a real implementation, this would load from the config file
      // For now, we'll load from environment or use default configuration
      const defaultConfig: DatabaseConfig = {
        profiles: [
          {
            id: 'sandbox',
            name: 'sandbox',
            displayName: 'Sandbox Environment',
            environment: 'sandbox',
            connection: {
              host: process.env.DB_HOST || 'localhost',
              port: parseInt(process.env.DB_PORT || '9499'),
              database: process.env.DB_NAME || 'dbraparla',
              user: process.env.DB_USER || 'root',
              password: process.env.DB_PASSWORD || ''
            },
            aws: {
              region: process.env.AWS_REGION || 'us-east-2',
              profile: process.env.AWS_PROFILE || 'dosandbox',
              rdsIdentifier: process.env.RDS_INSTANCE_IDENTIFIER || 'rds-sandbox-000000-hariapp'
            },
            ssmTunnel: {
              remoteHost: 'rds-sandbox-000000-hariapp.cluster-chzicvln3lbc.us-east-2.rds.amazonaws.com',
              remotePort: 3306,
              localPort: 9499,
              awsProfile: 'dosandbox',
              scriptPath: './scripts/ssm-connect.ps1'
            },
            metadata: {
              description: 'Sandbox database for testing and development',
              isActive: true,
              connectionStatus: 'unknown'
            }
          }
        ],
        settings: {
          defaultProfile: 'sandbox',
          sessionPersistence: true,
          connectionTimeout: 30000
        }
      }

      this.config = defaultConfig
      this.profiles.clear()

      for (const profile of defaultConfig.profiles) {
        if (this.validateProfile(profile)) {
          this.profiles.set(profile.id, profile)
          logger.info(`Loaded database profile: ${profile.id}`)
        } else {
          logger.warn(`Invalid profile configuration: ${profile.id}`)
        }
      }

      logger.info(`Loaded ${this.profiles.size} database profiles`)
    } catch (error) {
      logger.error('Failed to load database profiles:', error)
      throw new Error('Failed to initialize database profiles')
    }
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
    try {
      const newProfile = this.profiles.get(id)
      if (!newProfile) {
        logger.warn(`Profile not found: ${id}`)
        return false
      }

      // Deactivate all profiles
      for (const profile of this.profiles.values()) {
        profile.metadata.isActive = false
      }

      // Activate the new profile
      newProfile.metadata.isActive = true
      newProfile.metadata.lastConnected = new Date().toISOString()

      logger.info(`Switched to database profile: ${id}`)
      return true
    } catch (error) {
      logger.error(`Failed to set active profile: ${id}`, error)
      return false
    }
  }

  updateProfileStatus(id: string, status: DatabaseProfile['metadata']['connectionStatus']): void {
    const profile = this.profiles.get(id)
    if (profile) {
      profile.metadata.connectionStatus = status
      logger.debug(`Updated profile ${id} status to: ${status}`)
    }
  }

  validateProfile(profile: DatabaseProfile): boolean {
    try {
      // Check required fields
      if (!profile.id || !profile.name || !profile.displayName || !profile.environment) {
        return false
      }

      // Check connection configuration
      if (!profile.connection.host || !profile.connection.port || !profile.connection.database) {
        return false
      }

      // Check AWS configuration
      if (!profile.aws.region || !profile.aws.profile || !profile.aws.rdsIdentifier) {
        return false
      }

      // Check SSH tunnel configuration
      if (!profile.ssmTunnel.remoteHost || !profile.ssmTunnel.localPort) {
        return false
      }

      return true
    } catch (error) {
      logger.error('Profile validation error:', error)
      return false
    }
  }

  getDefaultProfileId(): string {
    return this.config?.settings.defaultProfile || 'sandbox'
  }
}
