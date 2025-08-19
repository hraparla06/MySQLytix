import { DatabaseProfile } from './types'
import { DatabaseProfileManager } from './profiles'
import { logger } from '@/lib/logger'

// Only import mysql2 on server side
let mysql: typeof import('mysql2/promise') | null = null
if (typeof window === 'undefined') {
  try {
    mysql = require('mysql2/promise')
  } catch (error) {
    console.warn('mysql2 not available in this environment')
  }
}

export class DatabaseConnectionManager {
  private static instance: DatabaseConnectionManager
  private connections: Map<string, any>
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

  async getConnection(profileId?: string): Promise<any> {
    // Only allow connections on server side
    if (typeof window !== 'undefined') {
      throw new Error('Database connections are only available on the server side')
    }

    if (!mysql) {
      throw new Error('MySQL driver not available')
    }

    const profile = profileId 
      ? this.profileManager.getProfile(profileId)
      : this.profileManager.getActiveProfile()

    if (!profile) {
      throw new Error(`Database profile not found: ${profileId || 'active'}`)
    }

    if (!this.connections.has(profile.id)) {
      const connection = await this.createConnection(profile)
      this.connections.set(profile.id, connection)
      this.profileManager.updateProfileStatus(profile.id, 'connected')
    }

    return this.connections.get(profile.id)!
  }

  private async createConnection(profile: DatabaseProfile): Promise<any> {
    if (!mysql) {
      throw new Error('MySQL driver not available')
    }

    try {
      logger.info(`Creating connection to database: ${profile.id}`)
      
      const connection = await mysql.createConnection({
        host: profile.connection.host,
        port: profile.connection.port,
        user: profile.connection.user,
        password: profile.connection.password,
        database: profile.connection.database,
        ssl: {
          rejectUnauthorized: false
        },
        connectTimeout: 30000,
        timeout: 30000
      })

      // Test the connection
      await connection.execute('SELECT 1')
      
      logger.info(`Successfully connected to database: ${profile.id}`)
      return connection
    } catch (error) {
      logger.error(`Failed to connect to database: ${profile.id}`, error as Error)
      this.profileManager.updateProfileStatus(profile.id, 'error')
      throw error
    }
  }

  async testConnection(profileId: string): Promise<boolean> {
    try {
      const profile = this.profileManager.getProfile(profileId)
      if (!profile) {
        return false
      }

      logger.debug(`Testing connection to database: ${profileId}`)

      // Create a temporary connection for testing
      const testConnection = await mysql.createConnection({
        host: profile.connection.host,
        port: profile.connection.port,
        user: profile.connection.user,
        password: profile.connection.password,
        database: profile.connection.database,
        ssl: {
          rejectUnauthorized: false
        },
        connectTimeout: 10000
      })

      // Test with a simple query
      await testConnection.execute('SELECT 1')
      await testConnection.end()

      this.profileManager.updateProfileStatus(profileId, 'connected')
      logger.debug(`Connection test successful for: ${profileId}`)
      return true
    } catch (error) {
      logger.warn(`Connection test failed for: ${profileId}`, { error: (error as Error).message })
      this.profileManager.updateProfileStatus(profileId, 'error')
      return false
    }
  }

  async closeConnection(profileId: string): Promise<void> {
    try {
      const connection = this.connections.get(profileId)
      if (connection) {
        await connection.end()
        this.connections.delete(profileId)
        this.profileManager.updateProfileStatus(profileId, 'disconnected')
        logger.info(`Closed connection to database: ${profileId}`)
      }
    } catch (error) {
      logger.error(`Failed to close connection: ${profileId}`, error as Error)
    }
  }

  async closeAllConnections(): Promise<void> {
    try {
      const closePromises = Array.from(this.connections.keys()).map(profileId =>
        this.closeConnection(profileId)
      )
      await Promise.all(closePromises)
      logger.info('Closed all database connections')
    } catch (error) {
      logger.error('Failed to close all connections:', error as Error)
    }
  }

  getActiveConnection(): Promise<mysql.Connection> {
    return this.getConnection()
  }
}
