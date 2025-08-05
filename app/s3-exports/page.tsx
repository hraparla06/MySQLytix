"use client"

import { withPageAuthRequired } from '@auth0/nextjs-auth0'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RefreshCw, Download, Database, Cloud, ExternalLink, FolderOpen } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useExportsList, useBucketInfo, useStartExport, useDeleteExport, useDownloadExport } from "@/hooks/use-exports"
import { useState } from "react"

function S3ExportsPage() {
  const [selectedExportType, setSelectedExportType] = useState<'performance_metrics' | 'slow_queries' | 'index_analysis' | 'cloudwatch_metrics'>('performance_metrics')
  
  // API hooks
  const { data: exportsData, isLoading: exportsLoading, error: exportsError, refetch: refetchExports } = useExportsList()
  const { data: bucketData, isLoading: bucketLoading } = useBucketInfo()
  const startExportMutation = useStartExport()
  const deleteExportMutation = useDeleteExport()
  const downloadExportMutation = useDownloadExport()

  const exports = exportsData?.data || []
  const buckets = bucketData?.data || []

  const handleStartExport = async () => {
    try {
      await startExportMutation.mutateAsync({
        type: selectedExportType,
        database: 'dbraparla',
        timeRange: '24h'
      })
      alert('Export started successfully!')
    } catch (error) {
      alert(`Failed to start export: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const handleDeleteExport = async (exportId: string) => {
    if (confirm('Are you sure you want to delete this export?')) {
      try {
        await deleteExportMutation.mutateAsync(exportId)
        alert('Export deleted successfully!')
      } catch (error) {
        alert(`Failed to delete export: ${error instanceof Error ? error.message : 'Unknown error'}`)
      }
    }
  }

  const handleDownloadExport = async (exportId: string) => {
    try {
      await downloadExportMutation.mutateAsync(exportId)
    } catch (error) {
      alert(`Failed to download export: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
  const openAthenaConsole = () => {
    window.open('https://console.aws.amazon.com/athena/', '_blank')
  }

  const viewS3Bucket = (bucketName: string) => {
    window.open(`https://console.aws.amazon.com/s3/buckets/${bucketName}`, '_blank')
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 mt-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">S3 Data Exports</h1>
        <p className="text-gray-600">Centralized data storage and export management for Aurora monitoring data</p>
      </div>

      {exportsError && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-700">
            Error loading exports: {exportsError.message}
          </AlertDescription>
        </Alert>
      )}

      {/* S3 Bucket Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {bucketLoading ? (
          <div className="col-span-3 text-center text-gray-500">Loading bucket information...</div>
        ) : buckets.length > 0 ? (
          buckets.map((bucket, i) => (
            <Card key={i} className="border-blue-200 bg-blue-50">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Cloud className="h-5 w-5 text-blue-600" />
                    <Badge variant="outline" className="rounded-full">
                      {bucket.region}
                    </Badge>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => viewS3Bucket(bucket.name)}
                    className="h-8 w-8 p-0"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
                <h3 className="font-semibold text-blue-900 mb-3">{bucket.name}</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-blue-700">Total Size:</span>
                    <span className="font-medium text-blue-900">{bucket.totalSize}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Files:</span>
                    <span className="font-medium text-blue-900">{bucket.files}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Last Activity:</span>
                    <span className="font-medium text-blue-900">{bucket.lastActivity}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-3 text-center text-gray-500">No bucket information available</div>
        )}
      </div>

      {/* Export Type Selector */}
      <Card className="shadow-lg border-0 rounded-2xl mb-8 bg-gradient-to-r from-green-50 to-blue-50">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Create New Export</h3>
              <p className="text-gray-600">Select the type of data you want to export</p>
            </div>
            <div className="flex items-center gap-4">
              <Select 
                value={selectedExportType} 
                onValueChange={(value: any) => setSelectedExportType(value)}
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Select export type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="performance_metrics">Performance Metrics</SelectItem>
                  <SelectItem value="slow_queries">Slow Queries</SelectItem>
                  <SelectItem value="index_analysis">Index Analysis</SelectItem>
                  <SelectItem value="cloudwatch_metrics">CloudWatch Metrics</SelectItem>
                </SelectContent>
              </Select>
              <Button 
                onClick={handleStartExport}
                disabled={startExportMutation.isPending}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <Database className="h-4 w-4 mr-2" />
                {startExportMutation.isPending ? 'Starting...' : 'Start Export'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="shadow-lg border-0 rounded-2xl mb-8">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Quick Actions</CardTitle>
          <CardDescription className="text-gray-600 mt-2">
            Common export and analysis operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Button 
              variant="outline" 
              className="rounded-xl p-6 h-auto flex-col gap-2 hover:bg-blue-50"
              onClick={openAthenaConsole}
            >
              <ExternalLink className="h-6 w-6" />
              <span className="font-medium">Open Athena</span>
              <span className="text-xs text-gray-600">Query exported data</span>
            </Button>
            
            <Button variant="outline" className="rounded-xl p-6 h-auto flex-col gap-2 hover:bg-purple-50">
              <Download className="h-6 w-6" />
              <span className="font-medium">Download Reports</span>
              <span className="text-xs text-gray-600">Get CSV/JSON files</span>
            </Button>
            
            <Button variant="outline" className="rounded-xl p-6 h-auto flex-col gap-2 hover:bg-orange-50">
              <FolderOpen className="h-6 w-6" />
              <span className="font-medium">Manage Retention</span>
              <span className="text-xs text-gray-600">Configure lifecycle</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Export History */}
      <Card className="shadow-lg border-0 rounded-2xl mb-8">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-xl font-bold text-gray-900">Export History</CardTitle>
              <CardDescription className="text-gray-600 mt-2">
                Recent data exports and their status
              </CardDescription>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              className="rounded-full"
              onClick={() => refetchExports()}
              disabled={exportsLoading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${exportsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader className="bg-gray-50">
                <TableRow>
                  <TableHead className="font-semibold text-gray-700">Export ID</TableHead>
                  <TableHead className="font-semibold text-gray-700">Database</TableHead>
                  <TableHead className="font-semibold text-gray-700">Type</TableHead>
                  <TableHead className="font-semibold text-gray-700">Status</TableHead>
                  <TableHead className="font-semibold text-gray-700">Start Time</TableHead>
                  <TableHead className="font-semibold text-gray-700">Size</TableHead>
                  <TableHead className="font-semibold text-gray-700">Records</TableHead>
                  <TableHead className="font-semibold text-gray-700">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {exportsLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                      Loading exports...
                    </TableCell>
                  </TableRow>
                ) : exportsError ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-red-500 py-8">
                      Error loading exports: {exportsError.message}
                    </TableCell>
                  </TableRow>
                ) : exports.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                      No exports found. Start your first export above.
                    </TableCell>
                  </TableRow>
                ) : (
                  exports.map((exportItem, i) => (
                    <TableRow key={i} className="hover:bg-gray-50">
                      <TableCell className="font-mono text-xs font-medium">{exportItem.id}</TableCell>
                      <TableCell className="text-gray-600">{exportItem.database}</TableCell>
                      <TableCell className="text-gray-600">{exportItem.type.replace('_', ' ')}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            exportItem.status === "completed" ? "outline" : 
                            exportItem.status === "in_progress" ? "secondary" : "destructive"
                          }
                          className={`rounded-full ${
                            exportItem.status === "completed" ? "bg-green-50 text-green-700 border-green-200" :
                            exportItem.status === "in_progress" ? "bg-blue-50 text-blue-700 border-blue-200" :
                            "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {exportItem.status.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-gray-600 text-xs">
                        {new Date(exportItem.startTime).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-gray-600">{exportItem.size || '-'}</TableCell>
                      <TableCell className="text-gray-600">
                        {exportItem.records ? exportItem.records.toLocaleString() : '-'}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          {exportItem.status === "completed" && (
                            <>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-full text-xs"
                                onClick={() => handleDownloadExport(exportItem.id)}
                                disabled={downloadExportMutation.isPending}
                              >
                                Download
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-full text-xs text-red-600 border-red-200 hover:bg-red-50"
                                onClick={() => handleDeleteExport(exportItem.id)}
                                disabled={deleteExportMutation.isPending}
                              >
                                Delete
                              </Button>
                            </>
                          )}
                          {exportItem.status === "failed" && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="rounded-full text-xs text-red-600 border-red-200 hover:bg-red-50"
                              onClick={() => alert(`Export failed: ${exportItem.error || 'Unknown error'}`)}
                            >
                              View Error
                            </Button>
                          )}
                          {exportItem.status === "in_progress" && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="rounded-full text-xs"
                              disabled
                            >
                              {exportItem.progress ? `${exportItem.progress}%` : 'In Progress...'}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Athena Query Templates */}
      <Card className="shadow-lg border-0 rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">Athena Query Templates</CardTitle>
          <CardDescription className="text-gray-600 mt-2">
            Pre-built queries for analyzing exported data
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="font-medium text-gray-900">Performance Metrics Queries</h4>
              <div className="bg-gray-50 p-4 rounded-lg">
                <pre className="text-xs text-gray-700 whitespace-pre-wrap">
{`-- Top CPU usage by hour
SELECT 
  date_trunc('hour', timestamp) as hour,
  AVG(cpu_percent) as avg_cpu
FROM aurora_metrics.performance_data
WHERE date >= current_date - interval '7' day
GROUP BY 1 ORDER BY 2 DESC;`}
                </pre>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="mt-2 rounded-full text-xs"
                  onClick={() => navigator.clipboard.writeText("-- Top CPU usage by hour\nSELECT \n  date_trunc('hour', timestamp) as hour,\n  AVG(cpu_percent) as avg_cpu\nFROM aurora_metrics.performance_data\nWHERE date >= current_date - interval '7' day\nGROUP BY 1 ORDER BY 2 DESC;")}
                >
                  Copy Query
                </Button>
              </div>
            </div>
            
            <div className="space-y-4">
              <h4 className="font-medium text-gray-900">Query Analysis</h4>
              <div className="bg-gray-50 p-4 rounded-lg">
                <pre className="text-xs text-gray-700 whitespace-pre-wrap">
{`-- Slowest queries analysis
SELECT 
  query_pattern,
  AVG(execution_time) as avg_time,
  COUNT(*) as frequency
FROM aurora_metrics.slow_queries
WHERE date >= current_date - interval '1' day
GROUP BY 1 ORDER BY 2 DESC LIMIT 10;`}
                </pre>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="mt-2 rounded-full text-xs"
                  onClick={() => navigator.clipboard.writeText("-- Slowest queries analysis\nSELECT \n  query_pattern,\n  AVG(execution_time) as avg_time,\n  COUNT(*) as frequency\nFROM aurora_metrics.slow_queries\nWHERE date >= current_date - interval '1' day\nGROUP BY 1 ORDER BY 2 DESC LIMIT 10;")}
                >
                  Copy Query
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default withPageAuthRequired(S3ExportsPage)
