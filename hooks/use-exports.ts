"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'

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

export function useExportsList() {
  return useQuery<{ data: ExportJob[]; metadata: any }>({
    queryKey: ['exports-list'],
    queryFn: async () => {
      const response = await fetch('/api/exports/list')
      if (!response.ok) {
        throw new Error('Failed to fetch exports')
      }
      return response.json()
    },
    refetchInterval: 10000, // Refresh every 10 seconds
    staleTime: 5000,
    retry: 2,
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 10000),
  })
}

export function useStartExport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (exportData: { 
      type: ExportJob['type']
      database: string
      timeRange?: string 
    }) => {
      const response = await fetch('/api/exports/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(exportData)
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to start export')
      }
      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exports-list'] })
    }
  })
}

export function useExportStatus(exportId: string, enabled: boolean = true) {
  return useQuery({
    queryKey: ['export-status', exportId],
    queryFn: async () => {
      const response = await fetch(`/api/exports/status/${exportId}`)
      if (!response.ok) {
        throw new Error('Failed to fetch export status')
      }
      return response.json()
    },
    enabled,
    refetchInterval: (data) => {
      // Stop polling if export is completed or failed
      const status = data?.data?.status
      return status === 'in_progress' ? 5000 : false
    },
    retry: 2
  })
}

export function useDeleteExport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (exportId: string) => {
      const response = await fetch(`/api/exports/delete/${exportId}`, {
        method: 'DELETE'
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to delete export')
      }
      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exports-list'] })
    }
  })
}

export function useDownloadExport() {
  return useMutation({
    mutationFn: async (exportId: string) => {
      const response = await fetch(`/api/exports/download/${exportId}`)
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to generate download URL')
      }
      const data = await response.json()
      return data.downloadUrl
    },
    onSuccess: (downloadUrl: string) => {
      // Open download URL in new tab
      window.open(downloadUrl, '_blank')
    }
  })
}

export function useBucketInfo() {
  return useQuery<{ data: S3BucketInfo[]; metadata: any }>({
    queryKey: ['bucket-info'],
    queryFn: async () => {
      const response = await fetch('/api/exports/buckets')
      if (!response.ok) {
        throw new Error('Failed to fetch bucket info')
      }
      return response.json()
    },
    staleTime: 60000, // 1 minute
    refetchInterval: 300000, // Refresh every 5 minutes
    retry: 2
  })
}
