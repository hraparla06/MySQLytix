// components/alerts/alert-card.tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AlertTriangle, CheckCircle, Clock, Trash2, Edit } from 'lucide-react'
import { AlarmInfo } from '@/lib/cloudwatch-alarms'

interface AlertCardProps {
  alarm: AlarmInfo
  onEdit: (alarm: AlarmInfo) => void
  onDelete: (alarmName: string) => void
}

export function AlertCard({ alarm, onEdit, onDelete }: AlertCardProps) {
  const getStatusIcon = (state: string) => {
    switch (state) {
      case 'OK':
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'ALARM':
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      case 'INSUFFICIENT_DATA':
        return <Clock className="h-4 w-4 text-yellow-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const getStatusColor = (state: string) => {
    switch (state) {
      case 'OK':
        return 'bg-green-50 text-green-700 border-green-200'
      case 'ALARM':
        return 'bg-red-50 text-red-700 border-red-200'
      case 'INSUFFICIENT_DATA':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200'
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200'
    }
  }

  const formatTimestamp = (timestamp?: Date) => {
    if (!timestamp) return 'Unknown'
    return new Date(timestamp).toLocaleString()
  }

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold">
            {alarm.alarmName}
          </CardTitle>
          <div className="flex items-center gap-2">
            {getStatusIcon(alarm.stateValue)}
            <Badge className={`rounded-full ${getStatusColor(alarm.stateValue)}`}>
              {alarm.stateValue}
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-medium text-gray-600">Metric:</span>
            <p className="text-gray-900">{alarm.metricName}</p>
          </div>
          <div>
            <span className="font-medium text-gray-600">Threshold:</span>
            <p className="text-gray-900">
              {alarm.comparisonOperator === 'GreaterThanThreshold' ? '>' : 
               alarm.comparisonOperator === 'LessThanThreshold' ? '<' : 
               alarm.comparisonOperator} {alarm.threshold}
            </p>
          </div>
        </div>

        {alarm.description && (
          <div className="text-sm">
            <span className="font-medium text-gray-600">Description:</span>
            <p className="text-gray-700 mt-1">{alarm.description}</p>
          </div>
        )}

        {alarm.stateReason && (
          <div className="text-sm">
            <span className="font-medium text-gray-600">Status Reason:</span>
            <p className="text-gray-700 mt-1">{alarm.stateReason}</p>
          </div>
        )}

        <div className="text-xs text-gray-500">
          Last updated: {formatTimestamp(alarm.stateUpdatedTimestamp)}
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(alarm)}
            className="flex items-center gap-1"
          >
            <Edit className="h-3 w-3" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDelete(alarm.alarmName)}
            className="flex items-center gap-1 text-red-600 hover:text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3 w-3" />
            Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
