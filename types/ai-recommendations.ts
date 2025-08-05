// AI-related TypeScript interfaces and types

export interface AIRecommendation {
  id: string
  type: 'index' | 'rewrite' | 'configuration' | 'architecture'
  severity: 'critical' | 'high' | 'medium' | 'low'
  title: string
  description: string
  sqlCommand?: string
  optimizedQuery?: string
  expectedImprovement: string
  businessImpact: string
  implementationEffort: 'low' | 'medium' | 'high'
  riskLevel: 'low' | 'medium' | 'high'
  confidence: number // 0-100
  reasoning: string
}

export interface AIOptimizationResponse {
  recommendations: AIRecommendation[]
  optimizedQuery?: string
  performanceScore: number
  summary: string
  estimatedImprovements: {
    executionTime: string
    resourceUsage: string
    scalability: string
  }
  metadata?: {
    provider: string
    model: string
    endpoint: string
    processingTimeMs: number
    timestamp: string
  }
}

export interface AIOptimizationRequest {
  query: string
  explainPlan: any[]
  context: {
    database: string
    executionTime?: string
    rowsExamined?: number
    frequency?: number
  }
}

export interface AIHealthStatus {
  status: 'healthy' | 'unhealthy' | 'disabled' | 'misconfigured' | 'error'
  provider?: string
  model?: string
  endpoint?: string
  message?: string
  timestamp?: string
}

export interface SageMakerConfig {
  endpointName: string
  region: string
  maxTokens: number
  temperature: number
  topP: number
  topK: number
  repetitionPenalty: number
}

export interface QueryContext {
  database: string
  executionTime?: string
  rowsExamined?: number
  frequency?: number
  tableSchemas?: any[]
  indexInformation?: any[]
  tableStatistics?: any[]
}

export interface AIAnalysisResult extends AIOptimizationResponse {
  explainAnalysis: any
  combinedScore: number
  recommendationSources: {
    ai: number
    ruleBased: number
    total: number
  }
}
