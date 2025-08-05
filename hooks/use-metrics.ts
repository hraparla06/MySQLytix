"use client"

import { useQuery } from "@tanstack/react-query"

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
  return useQuery<{ data: CloudWatchMetric[]; metadata: any }>({
    queryKey: ["cloudwatch-metrics", instanceId, hours],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (instanceId) params.append("instanceId", instanceId)
      params.append("hours", hours.toString())

      const response = await fetch(`/api/metrics/cloudwatch?${params}`)
      if (!response.ok) {
        throw new Error("Failed to fetch CloudWatch metrics")
      }
      return response.json()
    },
  })
}

export function useSlowQueries(instanceId?: string, maxQueries = 20) {
  return useQuery<{ data: SlowQuery[]; metadata: any; message?: string }>({
    queryKey: ["slow-queries", instanceId, maxQueries],
    queryFn: async () => {
      // Use the working debug API that returns real data from Aurora
      const response = await fetch("/api/debug/slow-queries-simple")
      if (!response.ok) {
        throw new Error("Failed to fetch slow queries")
      }
      return response.json()
    },
    refetchInterval: 30000, // Refresh every 30 seconds for real-time data
    staleTime: 15000, // Consider data stale after 15 seconds
    retry: 2,
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 10000),
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })
}

export function useIndexAnalysis() {
  return useQuery<{ data: IndexAnalysis[]; metadata: any; message?: string }>({
    queryKey: ["index-analysis"],
    queryFn: async () => {
      const response = await fetch("/api/metrics/index-analysis")
      if (!response.ok) {
        throw new Error("Failed to fetch index analysis")
      }
      return response.json()
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 10 * 60 * 1000, // Refresh every 10 minutes
    retry: 2,
  })
}
