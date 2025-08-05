// lib/cloudwatch-alarms.ts
import { 
  CloudWatchClient, 
  PutMetricAlarmCommand, 
  DescribeAlarmsCommand, 
  DeleteAlarmsCommand,
  AlarmType,
  ComparisonOperator,
  Statistic
} from '@aws-sdk/client-cloudwatch'
import { 
  SNSClient, 
  CreateTopicCommand, 
  SubscribeCommand, 
  ListSubscriptionsByTopicCommand 
} from '@aws-sdk/client-sns'

const cloudWatchClient = new CloudWatchClient({ 
  region: process.env.AWS_REGION 
})

const snsClient = new SNSClient({ 
  region: process.env.AWS_REGION 
})

export interface CreateAlarmParams {
  alarmName: string
  metricName: string
  threshold: number
  comparisonOperator?: ComparisonOperator
  evaluationPeriods?: number
  datapointsToAlarm?: number
  period?: number
  statistic?: Statistic
  description?: string
}

export interface AlarmInfo {
  alarmName: string
  metricName: string
  threshold: number
  comparisonOperator: string
  stateValue: string
  stateReason?: string
  stateUpdatedTimestamp?: Date
  description?: string
}

export class CloudWatchAlarmsService {
  async createAlarm(params: CreateAlarmParams): Promise<boolean> {
    try {
      const command = new PutMetricAlarmCommand({
        AlarmName: `MySQL-Aurora-${params.alarmName}`,
        ComparisonOperator: params.comparisonOperator || ComparisonOperator.GreaterThanThreshold,
        EvaluationPeriods: params.evaluationPeriods || parseInt(process.env.ALARM_EVALUATION_PERIODS || '2'),
        MetricName: params.metricName,
        Namespace: 'AWS/RDS',
        Period: params.period || parseInt(process.env.ALARM_PERIOD || '300'),
        Statistic: params.statistic || Statistic.Average,
        Threshold: params.threshold,
        ActionsEnabled: true,
        AlarmActions: process.env.SNS_TOPIC_ARN ? [process.env.SNS_TOPIC_ARN] : [],
        AlarmDescription: params.description || `Alert when ${params.metricName} exceeds ${params.threshold}`,
        Dimensions: [
          {
            Name: 'DBInstanceIdentifier',
            Value: process.env.RDS_INSTANCE_IDENTIFIER
          }
        ],
        DatapointsToAlarm: params.datapointsToAlarm || parseInt(process.env.ALARM_DATAPOINTS_TO_ALARM || '2'),
        TreatMissingData: 'notBreaching'
      })

      await cloudWatchClient.send(command)
      return true
    } catch (error) {
      console.error('Failed to create alarm:', error)
      throw error
    }
  }

  async listAlarms(): Promise<AlarmInfo[]> {
    try {
      const command = new DescribeAlarmsCommand({
        AlarmNamePrefix: 'MySQL-Aurora-',
        MaxRecords: 100
      })

      const response = await cloudWatchClient.send(command)
      
      return (response.MetricAlarms || []).map(alarm => ({
        alarmName: alarm.AlarmName?.replace('MySQL-Aurora-', '') || '',
        metricName: alarm.MetricName || '',
        threshold: alarm.Threshold || 0,
        comparisonOperator: alarm.ComparisonOperator || '',
        stateValue: alarm.StateValue || 'UNKNOWN',
        stateReason: alarm.StateReason,
        stateUpdatedTimestamp: alarm.StateUpdatedTimestamp,
        description: alarm.AlarmDescription
      }))
    } catch (error) {
      console.error('Failed to list alarms:', error)
      throw error
    }
  }

  async deleteAlarm(alarmName: string): Promise<boolean> {
    try {
      const command = new DeleteAlarmsCommand({
        AlarmNames: [`MySQL-Aurora-${alarmName}`]
      })

      await cloudWatchClient.send(command)
      return true
    } catch (error) {
      console.error('Failed to delete alarm:', error)
      throw error
    }
  }

  async setupSNSTopic(): Promise<string | null> {
    try {
      if (!process.env.SNS_TOPIC_ARN) {
        // Create topic if not exists
        const createTopicCommand = new CreateTopicCommand({
          Name: 'MySQL-Aurora-Alerts'
        })
        
        const topicResponse = await snsClient.send(createTopicCommand)
        
        // Subscribe email if provided
        if (process.env.ALARM_EMAIL_ENDPOINT && topicResponse.TopicArn) {
          const subscribeCommand = new SubscribeCommand({
            TopicArn: topicResponse.TopicArn,
            Protocol: 'email',
            Endpoint: process.env.ALARM_EMAIL_ENDPOINT
          })
          
          await snsClient.send(subscribeCommand)
        }
        
        return topicResponse.TopicArn || null
      }
      
      return process.env.SNS_TOPIC_ARN
    } catch (error) {
      console.error('Failed to setup SNS topic:', error)
      throw error
    }
  }
}

export const cloudWatchAlarmsService = new CloudWatchAlarmsService()

export const AVAILABLE_METRICS = [
  {
    name: 'CPUUtilization',
    label: 'CPU Utilization',
    unit: 'Percent',
    description: 'The percentage of CPU utilization'
  },
  {
    name: 'DatabaseConnections',
    label: 'Database Connections',
    unit: 'Count',
    description: 'The number of database connections in use'
  },
  {
    name: 'FreeableMemory',
    label: 'Freeable Memory',
    unit: 'Bytes',
    description: 'The amount of available random access memory'
  },
  {
    name: 'ReadLatency',
    label: 'Read Latency',
    unit: 'Seconds',
    description: 'The average amount of time taken per disk I/O operation'
  },
  {
    name: 'WriteLatency',
    label: 'Write Latency',
    unit: 'Seconds',
    description: 'The average amount of time taken per disk I/O operation'
  },
  {
    name: 'ReadIOPS',
    label: 'Read IOPS',
    unit: 'Count/Second',
    description: 'The average number of disk read I/O operations per second'
  },
  {
    name: 'WriteIOPS',
    label: 'Write IOPS',
    unit: 'Count/Second',
    description: 'The average number of disk write I/O operations per second'
  },
  {
    name: 'NetworkReceiveThroughput',
    label: 'Network Receive Throughput',
    unit: 'Bytes/Second',
    description: 'The incoming network traffic on the DB instance'
  },
  {
    name: 'NetworkTransmitThroughput',
    label: 'Network Transmit Throughput',
    unit: 'Bytes/Second',
    description: 'The outgoing network traffic on the DB instance'
  }
]
