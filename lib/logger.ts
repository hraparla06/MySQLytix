import { NextRequest } from 'next/server';

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, any>;
  userId?: string;
  requestId?: string;
  duration?: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableCloudWatch?: boolean;
  service: string;
  environment: string;
}

class Logger {
  private config: LoggerConfig;
  
  constructor(config: LoggerConfig) {
    this.config = config;
  }

  debug(message: string, context?: Record<string, any>): void {
    this.log(LogLevel.DEBUG, message, context);
  }

  info(message: string, context?: Record<string, any>): void {
    this.log(LogLevel.INFO, message, context);
  }

  warn(message: string, context?: Record<string, any>): void {
    this.log(LogLevel.WARN, message, context);
  }

  error(message: string, error?: Error, context?: Record<string, any>): void {
    const errorContext = error ? {
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
      ...context,
    } : context;

    this.log(LogLevel.ERROR, message, errorContext);
  }

  private log(level: LogLevel, message: string, context?: Record<string, any>): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
    };

    if (this.config.enableConsole) {
      this.logToConsole(entry);
    }

    if (this.config.enableCloudWatch) {
      this.logToCloudWatch(entry);
    }
  }

  private shouldLog(level: LogLevel): boolean {
    const levels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];
    const configLevelIndex = levels.indexOf(this.config.level);
    const currentLevelIndex = levels.indexOf(level);
    
    return currentLevelIndex >= configLevelIndex;
  }

  private logToConsole(entry: LogEntry): void {
    const { timestamp, level, message, context } = entry;
    const logMessage = `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    
    switch (level) {
      case LogLevel.DEBUG:
        console.debug(logMessage, context);
        break;
      case LogLevel.INFO:
        console.info(logMessage, context);
        break;
      case LogLevel.WARN:
        console.warn(logMessage, context);
        break;
      case LogLevel.ERROR:
        console.error(logMessage, context);
        break;
    }
  }

  private async logToCloudWatch(entry: LogEntry): Promise<void> {
    // TODO: Implement CloudWatch Logs integration
    // This would typically use AWS SDK to send logs to CloudWatch
    console.log('CloudWatch logging not implemented yet', entry);
  }
}

// Create logger instance
const loggerConfig: LoggerConfig = {
  level: (process.env.LOG_LEVEL as LogLevel) || LogLevel.INFO,
  enableConsole: process.env.NODE_ENV !== 'production',
  enableCloudWatch: process.env.ENABLE_CLOUDWATCH_LOGS === 'true',
  service: 'mysql-monitoring-dashboard',
  environment: process.env.NODE_ENV || 'development',
};

export const logger = new Logger(loggerConfig);

/**
 * Request logging middleware
 */
export interface RequestLogContext {
  method: string;
  url: string;
  userAgent?: string;
  ip?: string;
  userId?: string;
  duration?: number;
  statusCode?: number;
  error?: Error;
}

export function logRequest(
  request: NextRequest,
  context: Partial<RequestLogContext> = {}
): void {
  const logContext: RequestLogContext = {
    method: request.method,
    url: request.url,
    userAgent: request.headers.get('user-agent') || undefined,
    ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || undefined,
    ...context,
  };

  if (context.error) {
    logger.error(`${request.method} ${request.url} failed`, context.error, logContext);
  } else {
    logger.info(`${request.method} ${request.url}`, logContext);
  }
}

/**
 * Performance logging decorator
 */
export function withLogging<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  operationName: string
): (...args: T) => Promise<R> {
  return async (...args: T): Promise<R> => {
    const startTime = Date.now();
    
    try {
      logger.debug(`Starting ${operationName}`);
      
      const result = await fn(...args);
      const duration = Date.now() - startTime;
      
      logger.info(`Completed ${operationName}`, { duration });
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error(
        `Failed ${operationName}`,
        error as Error,
        { duration }
      );
      
      throw error;
    }
  };
}

/**
 * Database operation logging
 */
export function logDatabaseOperation(
  operation: string,
  table?: string,
  duration?: number,
  rowsAffected?: number
): void {
  logger.info(`Database operation: ${operation}`, {
    table,
    duration,
    rowsAffected,
  });
}

/**
 * API metrics logging
 */
export function logApiMetrics(
  endpoint: string,
  method: string,
  statusCode: number,
  duration: number,
  cacheHit?: boolean
): void {
  logger.info(`API metrics`, {
    endpoint,
    method,
    statusCode,
    duration,
    cacheHit,
  });
}

/**
 * Security event logging
 */
export function logSecurityEvent(
  event: string,
  details: Record<string, any>,
  severity: 'low' | 'medium' | 'high' = 'medium'
): void {
  logger.warn(`Security event: ${event}`, {
    ...details,
    severity,
  });
}

/**
 * AWS service interaction logging
 */
export function logAwsOperation(
  service: 'cloudwatch' | 'rds' | 's3' | 'opensearch',
  operation: string,
  success: boolean,
  duration?: number,
  error?: Error
): void {
  const message = `AWS ${service} ${operation} ${success ? 'succeeded' : 'failed'}`;
  
  if (success) {
    logger.info(message, { service, operation, duration });
  } else {
    logger.error(message, error, { service, operation, duration });
  }
}
