"use client"

import { useQuery } from "@tanstack/react-query"
import { useDatabase } from "@/lib/contexts/database-context"

interface CloudWatchMetric {
  name: string
  cpu: number
  memory: number
  connections: number
  readIOPS?: number
  writeIOPS?: number
}

interface SlowQuery {
  query: string
  time: string
  maxTime?: string
  db: string
  rowsExamined: number
  executions: number
  lastSeen: string | Date
  status: 'running' | 'completed'
  lockTime?: number
}

interface IndexAnalysis {
  index: string
  table: string
  size: string
  lastUsed: string
  type: "unused" | "duplicate" | "poorly_performing" | "well_optimized" | "rarely_used" | "moderate_usage" | "primary_key" | "no_usage_data"
  impactScore: number
  recommendation: string
  columns: string
  createdDate: string
}

export function useCloudWatchMetrics(instanceId?: string, hours = 24) {
  const { getActiveProfile } = useDatabase()
  const activeProfile = getActiveProfile()

  return useQuery<{ data: CloudWatchMetric[]; metadata: any }>({
    queryKey: ["cloudwatch-metrics", activeProfile?.id, instanceId, hours],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (instanceId) params.append("instanceId", instanceId)
      params.append("hours", hours.toString())
      if (activeProfile?.id) params.append("profileId", activeProfile.id)

      const response = await fetch(`/api/metrics/cloudwatch?${params}`)
      if (!response.ok) {
        throw new Error("Failed to fetch CloudWatch metrics")
      }
      return response.json()
    },
    enabled: !!activeProfile && activeProfile.metadata.connectionStatus === 'connected',
  })
}

export function useSlowQueries(instanceId?: string, maxQueries = 20) {
  const { getActiveProfile } = useDatabase()
  const activeProfile = getActiveProfile()

  return useQuery<{ data: SlowQuery[]; metadata: any; message?: string }>({
    queryKey: ["slow-queries", activeProfile?.id, instanceId, maxQueries],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (activeProfile?.id) params.append("profileId", activeProfile.id)
      if (instanceId) params.append("instanceId", instanceId)
      params.append("maxQueries", maxQueries.toString())

      // Use the working debug API that returns real data from Aurora
      const response = await fetch(`/api/debug/slow-queries-simple?${params}`)
      if (!response.ok) {
        throw new Error("Failed to fetch slow queries")
      }
      return response.json()
    },
    enabled: !!activeProfile && activeProfile.metadata.connectionStatus === 'connected',
    refetchInterval: 30000, // Refresh every 30 seconds for real-time data
    staleTime: 15000, // Consider data stale after 15 seconds
    retry: 2,
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 10000),
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

export function useIndexAnalysis() {
  const { getActiveProfile } = useDatabase()
  const activeProfile = getActiveProfile()

  return useQuery<{ data: IndexAnalysis[]; metadata: any; message?: string }>({
    queryKey: ["index-analysis", activeProfile?.id],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (activeProfile?.id) params.append("profileId", activeProfile.id)

      const response = await fetch(`/api/metrics/index-analysis?${params}`)
      if (!response.ok) {
        throw new Error("Failed to fetch index analysis")
      }
      return response.json()
    },
    enabled: !!activeProfile && activeProfile.metadata.connectionStatus === 'connected',
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 10 * 60 * 1000, // Refresh every 10 minutes
    retry: 2,
  })
}
