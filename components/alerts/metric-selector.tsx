// components/alerts/metric-selector.tsx
'use client'
import { useState, useEffect } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'

interface MetricOption {
  name: string
  label: string
  unit: string
  description: string
}

interface MetricSelectorProps {
  value?: string
  onValueChange: (value: string) => void
  disabled?: boolean
}

export function MetricSelector({ value, onValueChange, disabled }: MetricSelectorProps) {
  const [metrics, setMetrics] = useState<MetricOption[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAvailableMetrics()
  }, [])

  const fetchAvailableMetrics = async () => {
    try {
      const response = await fetch('/api/alerts/metrics/available')
      const data = await response.json()
      
      if (data.success) {
        setMetrics(data.data)
      }
    } catch (error) {
      console.error('Failed to fetch metrics:', error)
    } finally {
      setLoading(false)
    }
  }

  const selectedMetric = metrics.find(m => m.name === value)

  return (
    <div className="space-y-2">
      <Label htmlFor="metric-select">Metric to Monitor</Label>
      <Select
        value={value}
        onValueChange={onValueChange}
        disabled={disabled || loading}
      >
        <SelectTrigger>
          <SelectValue placeholder={loading ? "Loading metrics..." : "Select a metric"} />
        </SelectTrigger>
        <SelectContent>
          {metrics.map(metric => (
            <SelectItem key={metric.name} value={metric.name}>
              <div className="flex flex-col">
                <span className="font-medium">{metric.label}</span>
                <span className="text-xs text-gray-500">{metric.description}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      
      {selectedMetric && (
        <div className="text-xs text-gray-600 mt-1">
          <span className="font-medium">Unit:</span> {selectedMetric.unit}
        </div>
      )}
    </div>
  )
}
