import { useMutation, useQuery } from '@tanstack/react-query'
import { type AIOptimizationResponse } from '@/lib/ai/sagemaker-optimizer'

interface AIOptimizationRequest {
  query: string
  explainPlan: any[]
  context: {
    database: string
    executionTime?: string
    rowsExamined?: number
    frequency?: number
  }
}

interface AIHealthStatus {
  status: 'healthy' | 'unhealthy' | 'disabled' | 'misconfigured' | 'error'
  provider?: string
  model?: string
  endpoint?: string
  message?: string
  timestamp?: string
}

// Hook for AI optimization
export function useAIOptimization() {
  return useMutation({
    mutationFn: async (request: AIOptimizationRequest): Promise<AIOptimizationResponse> => {
      const response = await fetch('/api/ai/sagemaker-optimization', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.details || errorData.error || 'AI optimization failed')
      }

      const data = await response.json()
      
      if (!data.success) {
        throw new Error(data.error || 'AI optimization failed')
      }

      return data.data
    },
    retry: 1, // Retry once on failure
    retryDelay: 1000, // Wait 1 second before retry
  })
}

// Hook for AI service health status
export function useAIStatus() {
  return useQuery({
    queryKey: ['ai-status'],
    queryFn: async (): Promise<AIHealthStatus> => {
      const response = await fetch('/api/ai/sagemaker-optimization', {
        method: 'GET',
      })

      if (!response.ok) {
        const errorData = await response.json()
        return {
          status: 'error',
          message: errorData.message || 'Health check failed'
        }
      }

      return await response.json()
    },
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
    staleTime: 2 * 60 * 1000, // Consider stale after 2 minutes
    retry: false, // Don't retry health checks
  })
}
