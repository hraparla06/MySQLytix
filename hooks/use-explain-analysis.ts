import { useMutation } from '@tanstack/react-query'

interface ExplainAnalysisRequest {
  query: string
  database?: string
}

interface ExplainResult {
  id: number
  select_type: string
  table: string
  type: string
  possible_keys: string | null
  key: string | null
  key_len: string | null
  ref: string | null
  rows: number
  filtered: number
  Extra: string
}

interface OptimizationRecommendation {
  severity: 'critical' | 'high' | 'medium' | 'low'
  category: 'index_missing' | 'filesort' | 'full_scan' | 'composite_index' | 'query_structure'
  title: string
  description: string
  suggestedIndex?: string
  sqlCommand?: string
  expectedImprovement: string
  reasoning: string
}

interface QueryAnalysisResult {
  explainResult: ExplainResult[]
  recommendations: OptimizationRecommendation[]
  performanceScore: number
  issues: string[]
  estimatedImpact: {
    rowsExaminedReduction: string
    expectedSpeedImprovement: string
    indexSizeImpact: string
  }
  originalQuery?: string
  analyzedQuery?: string
}

interface ExplainAnalysisResponse {
  success: boolean
  data: QueryAnalysisResult
  metadata: {
    analyzedAt: string
    query: string
    database: string
  }
}

export function useExplainAnalysis() {
  return useMutation<ExplainAnalysisResponse, Error, ExplainAnalysisRequest>({
    mutationFn: async ({ query, database = 'mysql' }) => {
      console.log('Executing EXPLAIN analysis for query:', query.substring(0, 100) + '...')
      
      const response = await fetch('/api/query-optimization/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query, database }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Network error' }))
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`)
      }

      const result = await response.json()
      console.log('EXPLAIN analysis completed successfully')
      return result
    },
    onError: (error) => {
      console.error('EXPLAIN analysis failed:', error.message)
    },
    onSuccess: (data) => {
      console.log('Performance score:', data.data?.performanceScore)
      console.log('Recommendations count:', data.data?.recommendations?.length || 0)
    }
  })
}
