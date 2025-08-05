// components/alerts/alert-manager.tsx
'use client'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AlertTriangle, Plus, RefreshCw, Search } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCard } from './alert-card'
import { CreateAlertModal } from './create-alert-modal'
import { AlarmInfo } from '@/lib/cloudwatch-alarms'

export function AlertManager() {
  const [alarms, setAlarms] = useState<AlarmInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    fetchAlarms()
  }, [])

  const fetchAlarms = async () => {
    try {
      setError(null)
      const response = await fetch('/api/alerts/cloudwatch')
      const data = await response.json()

      if (data.success) {
        setAlarms(data.data)
      } else {
        setError(data.error || 'Failed to fetch alarms')
      }
    } catch (error) {
      setError('Network error occurred while fetching alarms')
      console.error('Error fetching alarms:', error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleRefresh = () => {
    setRefreshing(true)
    fetchAlarms()
  }

  const handleDeleteAlarm = async (alarmName: string) => {
    if (!confirm(`Are you sure you want to delete the alarm "${alarmName}"?`)) {
      return
    }

    try {
      const response = await fetch(`/api/alerts/cloudwatch?alarmName=${encodeURIComponent(alarmName)}`, {
        method: 'DELETE',
      })

      const result = await response.json()

      if (result.success) {
        setAlarms(prev => prev.filter(alarm => alarm.alarmName !== alarmName))
      } else {
        alert(`Failed to delete alarm: ${result.error}`)
      }
    } catch (error) {
      alert('Network error occurred while deleting alarm')
      console.error('Error deleting alarm:', error)
    }
  }

  const handleEditAlarm = (alarm: AlarmInfo) => {
    // For now, just show an alert. In Phase 4, we could implement edit functionality
    alert(`Edit functionality for "${alarm.alarmName}" will be available in a future update.`)
  }

  const filteredAlarms = alarms.filter(alarm =>
    alarm.alarmName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    alarm.metricName.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const alarmsByStatus = {
    ok: filteredAlarms.filter(a => a.stateValue === 'OK').length,
    alarm: filteredAlarms.filter(a => a.stateValue === 'ALARM').length,
    insufficient: filteredAlarms.filter(a => a.stateValue === 'INSUFFICIENT_DATA').length,
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="h-8 w-8 animate-spin text-gray-600" />
        <span className="ml-2 text-gray-600">Loading alerts...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">CloudWatch Alerts</h1>
          <p className="text-gray-600 mt-1">
            Monitor your MySQL Aurora database with automated alerts
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Create Alert
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="flex items-center p-6">
            <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-lg mr-4">
              <AlertTriangle className="h-6 w-6 text-gray-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{alarms.length}</p>
              <p className="text-sm text-gray-600">Total Alerts</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center p-6">
            <div className="flex items-center justify-center w-12 h-12 bg-green-100 rounded-lg mr-4">
              <div className="w-6 h-6 bg-green-600 rounded-full"></div>
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600">{alarmsByStatus.ok}</p>
              <p className="text-sm text-gray-600">OK</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center p-6">
            <div className="flex items-center justify-center w-12 h-12 bg-red-100 rounded-lg mr-4">
              <div className="w-6 h-6 bg-red-600 rounded-full"></div>
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600">{alarmsByStatus.alarm}</p>
              <p className="text-sm text-gray-600">Alarming</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center p-6">
            <div className="flex items-center justify-center w-12 h-12 bg-yellow-100 rounded-lg mr-4">
              <div className="w-6 h-6 bg-yellow-600 rounded-full"></div>
            </div>
            <div>
              <p className="text-2xl font-bold text-yellow-600">{alarmsByStatus.insufficient}</p>
              <p className="text-sm text-gray-600">Insufficient Data</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search alerts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-700">{error}</AlertDescription>
        </Alert>
      )}

      {/* Alert Cards */}
      {filteredAlarms.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <AlertTriangle className="h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {searchTerm ? 'No alerts found' : 'No alerts configured'}
            </h3>
            <p className="text-gray-600 text-center mb-4">
              {searchTerm 
                ? 'Try adjusting your search terms'
                : 'Create your first alert to start monitoring your database'
              }
            </p>
            {!searchTerm && (
              <Button onClick={() => setShowCreateModal(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create First Alert
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAlarms.map((alarm) => (
            <AlertCard
              key={alarm.alarmName}
              alarm={alarm}
              onEdit={handleEditAlarm}
              onDelete={handleDeleteAlarm}
            />
          ))}
        </div>
      )}

      {/* Create Alert Modal */}
      <CreateAlertModal
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
        onSuccess={fetchAlarms}
      />
    </div>
  )
}
