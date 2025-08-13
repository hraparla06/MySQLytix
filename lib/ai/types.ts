export interface QueryOptimizationRequest {
  query: string
  explainPlan: any[]
  context: {
    database: string
    executionTime?: string
    rowsExamined?: number
    frequency?: number
  }
}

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
}

export interface AIProvider {
  optimizeQuery(request: QueryOptimizationRequest): Promise<AIOptimizationResponse>
  testConnection(): Promise<boolean>
}
