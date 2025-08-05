// components/alerts/create-alert-modal.tsx
'use client'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MetricSelector } from './metric-selector'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'

const alertSchema = z.object({
  alarmName: z.string().min(1, 'Alarm name is required').max(50, 'Alarm name too long'),
  metricName: z.string().min(1, 'Metric selection is required'),
  threshold: z.number().min(0, 'Threshold must be positive'),
  comparisonOperator: z.enum(['GreaterThanThreshold', 'LessThanThreshold', 'GreaterThanOrEqualToThreshold', 'LessThanOrEqualToThreshold']),
  description: z.string().optional(),
})

type AlertFormData = z.infer<typeof alertSchema>

interface CreateAlertModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CreateAlertModal({ open, onOpenChange, onSuccess }: CreateAlertModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<AlertFormData>({
    resolver: zodResolver(alertSchema),
    defaultValues: {
      comparisonOperator: 'GreaterThanThreshold'
    }
  })

  const selectedMetric = watch('metricName')

  const onSubmit = async (data: AlertFormData) => {
    setIsSubmitting(true)
    setError(null)

    try {
      const response = await fetch('/api/alerts/cloudwatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      const result = await response.json()

      if (result.success) {
        reset()
        onOpenChange(false)
        onSuccess()
      } else {
        setError(result.error || 'Failed to create alert')
      }
    } catch (error) {
      setError('Network error occurred while creating alert')
      console.error('Error creating alert:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    reset()
    setError(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create New Alert</DialogTitle>
          <DialogDescription>
            Set up a CloudWatch alarm to monitor your MySQL Aurora database metrics.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert className="border-red-200 bg-red-50">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-700">{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="alarmName">Alert Name</Label>
            <Input
              id="alarmName"
              placeholder="e.g., High CPU Usage"
              {...register('alarmName')}
              disabled={isSubmitting}
            />
            {errors.alarmName && (
              <p className="text-sm text-red-600">{errors.alarmName.message}</p>
            )}
          </div>

          <MetricSelector
            value={selectedMetric}
            onValueChange={(value) => setValue('metricName', value)}
            disabled={isSubmitting}
          />
          {errors.metricName && (
            <p className="text-sm text-red-600">{errors.metricName.message}</p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="comparisonOperator">Comparison</Label>
              <Select
                value={watch('comparisonOperator')}
                onValueChange={(value) => setValue('comparisonOperator', value as any)}
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GreaterThanThreshold">Greater than (&gt;)</SelectItem>
                  <SelectItem value="GreaterThanOrEqualToThreshold">Greater than or equal (≥)</SelectItem>
                  <SelectItem value="LessThanThreshold">Less than (&lt;)</SelectItem>
                  <SelectItem value="LessThanOrEqualToThreshold">Less than or equal (≤)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="threshold">Threshold</Label>
              <Input
                id="threshold"
                type="number"
                step="0.01"
                placeholder="80"
                {...register('threshold', { valueAsNumber: true })}
                disabled={isSubmitting}
              />
              {errors.threshold && (
                <p className="text-sm text-red-600">{errors.threshold.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              placeholder="Description of when this alert should trigger..."
              {...register('description')}
              disabled={isSubmitting}
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Alert
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
