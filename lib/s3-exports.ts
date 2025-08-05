import { S3Client, ListObjectsV2Command, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { fromEnv } from '@aws-sdk/credential-providers'
import mysql from 'mysql2/promise'
import archiver from 'archiver'

export interface ExportJob {
  id: string
  type: 'performance_metrics' | 'slow_queries' | 'index_analysis' | 'cloudwatch_metrics'
  status: 'pending' | 'in_progress' | 'completed' | 'failed'
  database: string
  startTime: string
  completionTime?: string
  s3Path?: string
  size?: string
  records?: number
  error?: string
  progress?: number
}

export interface S3BucketInfo {
  name: string
  region: string
  totalSize: string
  files: number
  lastActivity: string
}

export class S3ExportsService {
  private s3Client: S3Client
  private bucketName: string
  private bucketPrefix: string
  private region: string

  constructor() {
    this.region = process.env.S3_REGION || 'us-east-2'
    this.s3Client = new S3Client({
      region: this.region,
      credentials: fromEnv()
    })
    this.bucketName = process.env.S3_BUCKET_NAME!
    this.bucketPrefix = process.env.S3_BUCKET_PREFIX || 'aurora-exports/'
  }

  async listExports(): Promise<ExportJob[]> {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: this.bucketPrefix,
        MaxKeys: 100
      })

      const response = await this.s3Client.send(command)
      const exports: ExportJob[] = []

      if (response.Contents) {
        for (const object of response.Contents) {
          if (object.Key && object.Key.endsWith('.json')) {
            // Get metadata from the object
            const getCommand = new GetObjectCommand({
              Bucket: this.bucketName,
              Key: object.Key
            })

            try {
              const metadataResponse = await this.s3Client.send(getCommand)
              if (metadataResponse.Body) {
                const metadataString = await metadataResponse.Body.transformToString()
                const metadata = JSON.parse(metadataString)
                
                exports.push({
                  id: metadata.id || object.Key.replace('.json', ''),
                  type: metadata.type || 'performance_metrics',
                  status: metadata.status || 'completed',
                  database: metadata.database || 'dbraparla',
                  startTime: metadata.startTime || object.LastModified?.toISOString() || new Date().toISOString(),
                  completionTime: metadata.completionTime,
                  s3Path: `s3://${this.bucketName}/${object.Key}`,
                  size: this.formatBytes(object.Size || 0),
                  records: metadata.records || 0
                })
              }
            } catch (error) {
              console.error(`Error reading metadata for ${object.Key}:`, error)
              // Create export entry with basic info if metadata read fails
              exports.push({
                id: object.Key.replace('.json', ''),
                type: 'performance_metrics',
                status: 'completed',
                database: 'dbraparla',
                startTime: object.LastModified?.toISOString() || new Date().toISOString(),
                s3Path: `s3://${this.bucketName}/${object.Key}`,
                size: this.formatBytes(object.Size || 0),
                records: 0
              })
            }
          }
        }
      }

      return exports.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
    } catch (error) {
      console.error('Error listing S3 exports:', error)
      throw new Error('Failed to list exports from S3')
    }
  }

  async startExport(type: ExportJob['type'], database: string, timeRange?: string): Promise<string> {
    const exportId = `export-${Date.now()}-${type}`
    const timestamp = new Date().toISOString()
    
    try {
      // Create initial metadata
      const metadata: ExportJob = {
        id: exportId,
        type,
        status: 'in_progress',
        database,
        startTime: timestamp,
        progress: 0
      }

      await this.saveMetadata(exportId, metadata)

      // Start export process in background
      this.performExport(exportId, type, database, timeRange).catch(error => {
        console.error(`Export ${exportId} failed:`, error)
        this.updateExportStatus(exportId, 'failed', { error: error.message })
      })

      return exportId
    } catch (error) {
      console.error('Error starting export:', error)
      throw new Error('Failed to start export')
    }
  }

  private async performExport(exportId: string, type: ExportJob['type'], database: string, timeRange?: string): Promise<void> {
    try {
      await this.updateExportStatus(exportId, 'in_progress', { progress: 10 })

      let data: any[] = []
      let recordCount = 0

      switch (type) {
        case 'performance_metrics':
          data = await this.exportPerformanceMetrics(timeRange)
          break
        case 'slow_queries':
          data = await this.exportSlowQueries(timeRange)
          break
        case 'index_analysis':
          data = await this.exportIndexAnalysis()
          break
        case 'cloudwatch_metrics':
          data = await this.exportCloudWatchMetrics(timeRange)
          break
        default:
          throw new Error(`Unsupported export type: ${type}`)
      }

      recordCount = data.length
      await this.updateExportStatus(exportId, 'in_progress', { progress: 50 })

      // Convert to JSON and compress
      const jsonData = JSON.stringify(data, null, 2)
      const exportData = Buffer.from(jsonData, 'utf8')

      await this.updateExportStatus(exportId, 'in_progress', { progress: 80 })

      // Upload to S3
      const s3Key = `${this.bucketPrefix}${type}/${new Date().toISOString().split('T')[0]}/${exportId}.json`
      
      const putCommand = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: s3Key,
        Body: exportData,
        ContentType: 'application/json',
        Metadata: {
          exportId,
          type,
          database,
          recordCount: recordCount.toString(),
          exportDate: new Date().toISOString()
        }
      })

      await this.s3Client.send(putCommand)

      // Update final status
      await this.updateExportStatus(exportId, 'completed', {
        completionTime: new Date().toISOString(),
        s3Path: `s3://${this.bucketName}/${s3Key}`,
        size: this.formatBytes(exportData.length),
        records: recordCount,
        progress: 100
      })

    } catch (error) {
      await this.updateExportStatus(exportId, 'failed', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        completionTime: new Date().toISOString()
      })
      throw error
    }
  }

  private async exportPerformanceMetrics(timeRange?: string): Promise<any[]> {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    })

    try {
      const query = `
        SELECT 
          NOW() as timestamp,
          'performance_metrics' as metric_type,
          VARIABLE_NAME as metric_name,
          VARIABLE_VALUE as metric_value
        FROM performance_schema.global_status 
        WHERE VARIABLE_NAME IN (
          'Threads_connected', 'Threads_running', 'Queries', 'Slow_queries',
          'Innodb_buffer_pool_pages_data', 'Innodb_buffer_pool_pages_free',
          'Innodb_rows_read', 'Innodb_rows_inserted', 'Innodb_rows_updated', 'Innodb_rows_deleted'
        )
        ORDER BY VARIABLE_NAME
      `
      
      const [rows] = await connection.execute(query)
      return rows as any[]
    } finally {
      await connection.end()
    }
  }

  private async exportSlowQueries(timeRange?: string): Promise<any[]> {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    })

    try {
      const query = `
        SELECT 
          DIGEST_TEXT as query_pattern,
          COUNT_STAR as executions,
          AVG_TIMER_WAIT / 1000000000 as avg_time_seconds,
          MAX_TIMER_WAIT / 1000000000 as max_time_seconds,
          SUM_ROWS_EXAMINED as total_rows_examined,
          SUM_ROWS_SENT as total_rows_sent,
          FIRST_SEEN,
          LAST_SEEN
        FROM performance_schema.events_statements_summary_by_digest 
        WHERE DIGEST_TEXT IS NOT NULL
          AND AVG_TIMER_WAIT > 1000000000
        ORDER BY AVG_TIMER_WAIT DESC 
        LIMIT 1000
      `
      
      const [rows] = await connection.execute(query)
      return rows as any[]
    } finally {
      await connection.end()
    }
  }

  private async exportIndexAnalysis(): Promise<any[]> {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '3306'),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    })

    try {
      const query = `
        SELECT 
          t.TABLE_SCHEMA as database_name,
          t.TABLE_NAME as table_name,
          t.INDEX_NAME as index_name,
          t.COLUMN_NAME as column_name,
          t.SEQ_IN_INDEX as column_position,
          t.NON_UNIQUE,
          t.INDEX_TYPE,
          ROUND(((s.DATA_LENGTH + s.INDEX_LENGTH) / 1024 / 1024), 2) AS size_mb,
          s.TABLE_ROWS as estimated_rows,
          COALESCE(i.COUNT_READ, 0) as read_operations,
          COALESCE(i.COUNT_WRITE, 0) as write_operations,
          COALESCE(i.COUNT_FETCH, 0) as fetch_operations
        FROM information_schema.STATISTICS t
        LEFT JOIN information_schema.TABLES s ON t.TABLE_SCHEMA = s.TABLE_SCHEMA AND t.TABLE_NAME = s.TABLE_NAME
        LEFT JOIN performance_schema.table_io_waits_summary_by_index_usage i 
          ON t.TABLE_SCHEMA = i.OBJECT_SCHEMA AND t.TABLE_NAME = i.OBJECT_NAME AND t.INDEX_NAME = i.INDEX_NAME
        WHERE t.TABLE_SCHEMA = DATABASE()
        ORDER BY t.TABLE_NAME, t.INDEX_NAME, t.SEQ_IN_INDEX
      `
      
      const [rows] = await connection.execute(query)
      return rows as any[]
    } finally {
      await connection.end()
    }
  }

  private async exportCloudWatchMetrics(timeRange?: string): Promise<any[]> {
    // For now, return placeholder data
    // In a real implementation, this would use the CloudWatch API
    return [
      {
        timestamp: new Date().toISOString(),
        metric_type: 'cloudwatch_placeholder',
        metric_name: 'CPUUtilization',
        metric_value: '0',
        note: 'CloudWatch integration not yet implemented'
      }
    ]
  }

  async getExportStatus(exportId: string): Promise<ExportJob> {
    try {
      const metadataKey = `${this.bucketPrefix}metadata/${exportId}.json`
      
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: metadataKey
      })

      const response = await this.s3Client.send(command)
      if (response.Body) {
        const metadataString = await response.Body.transformToString()
        return JSON.parse(metadataString)
      }

      throw new Error('Export metadata not found')
    } catch (error) {
      console.error(`Error getting export status for ${exportId}:`, error)
      throw new Error('Failed to get export status')
    }
  }

  async deleteExport(exportId: string): Promise<void> {
    try {
      // Delete both the data file and metadata
      const dataKey = `${this.bucketPrefix}*/${exportId}.json`
      const metadataKey = `${this.bucketPrefix}metadata/${exportId}.json`

      const deleteCommands = [
        new DeleteObjectCommand({ Bucket: this.bucketName, Key: metadataKey })
      ]

      // Find and delete the actual data file
      const listCommand = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: this.bucketPrefix
      })

      const listResponse = await this.s3Client.send(listCommand)
      if (listResponse.Contents) {
        for (const object of listResponse.Contents) {
          if (object.Key && object.Key.includes(exportId)) {
            deleteCommands.push(new DeleteObjectCommand({ 
              Bucket: this.bucketName, 
              Key: object.Key 
            }))
          }
        }
      }

      await Promise.all(deleteCommands.map(cmd => this.s3Client.send(cmd)))
    } catch (error) {
      console.error(`Error deleting export ${exportId}:`, error)
      throw new Error('Failed to delete export')
    }
  }

  async generateDownloadUrl(exportId: string): Promise<string> {
    try {
      // Find the export file
      const listCommand = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: this.bucketPrefix
      })

      const listResponse = await this.s3Client.send(listCommand)
      let exportKey: string | undefined

      if (listResponse.Contents) {
        for (const object of listResponse.Contents) {
          if (object.Key && object.Key.includes(exportId) && !object.Key.includes('metadata')) {
            exportKey = object.Key
            break
          }
        }
      }

      if (!exportKey) {
        throw new Error('Export file not found')
      }

      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: exportKey
      })

      // Generate presigned URL valid for 1 hour
      const signedUrl = await getSignedUrl(this.s3Client, command, { expiresIn: 3600 })
      return signedUrl
    } catch (error) {
      console.error(`Error generating download URL for ${exportId}:`, error)
      throw new Error('Failed to generate download URL')
    }
  }

  async getBucketInfo(): Promise<S3BucketInfo[]> {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: this.bucketPrefix
      })

      const response = await this.s3Client.send(command)
      let totalSize = 0
      let fileCount = 0
      let lastModified = new Date(0)

      if (response.Contents) {
        for (const object of response.Contents) {
          totalSize += object.Size || 0
          fileCount++
          if (object.LastModified && object.LastModified > lastModified) {
            lastModified = object.LastModified
          }
        }
      }

      return [{
        name: this.bucketName,
        region: this.region,
        totalSize: this.formatBytes(totalSize),
        files: fileCount,
        lastActivity: this.formatTimeAgo(lastModified)
      }]
    } catch (error) {
      console.error('Error getting bucket info:', error)
      return [{
        name: this.bucketName,
        region: this.region,
        totalSize: 'Unknown',
        files: 0,
        lastActivity: 'Unknown'
      }]
    }
  }

  private async saveMetadata(exportId: string, metadata: ExportJob): Promise<void> {
    const metadataKey = `${this.bucketPrefix}metadata/${exportId}.json`
    
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: metadataKey,
      Body: JSON.stringify(metadata, null, 2),
      ContentType: 'application/json'
    })

    await this.s3Client.send(command)
  }

  private async updateExportStatus(exportId: string, status: ExportJob['status'], updates: Partial<ExportJob> = {}): Promise<void> {
    try {
      const currentMetadata = await this.getExportStatus(exportId)
      const updatedMetadata = { ...currentMetadata, status, ...updates }
      await this.saveMetadata(exportId, updatedMetadata)
    } catch (error) {
      // If metadata doesn't exist yet, create it
      const metadata: ExportJob = {
        id: exportId,
        type: 'performance_metrics',
        status,
        database: 'dbraparla',
        startTime: new Date().toISOString(),
        ...updates
      }
      await this.saveMetadata(exportId, metadata)
    }
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  private formatTimeAgo(date: Date): string {
    const now = new Date().getTime()
    const diffMs = now - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins} minutes ago`
    
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours} hours ago`
    
    const diffDays = Math.floor(diffHours / 24)
    return `${diffDays} days ago`
  }
}

export const s3ExportsService = new S3ExportsService()
