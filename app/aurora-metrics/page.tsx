"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { LineChart, Line, AreaChart, Area, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts"
import { RefreshCw, TrendingUp, Database, Activity, AlertTriangle, Clock, BarChart3, HardDrive } from "lucide-react"
import { useCloudWatchMetrics } from "@/hooks/use-metrics"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"

export default function CloudWatchMetricsPage() {
  const {
    data: metricsData,
    isLoading: metricsLoading,
    error: metricsError,
    refetch: refetchMetrics,
  } = useCloudWatchMetrics()

  const performanceData = metricsData?.data || []
  
  // Calculate real statistics from actual CloudWatch data
  const stats = performanceData.length > 0 ? {
    avgCpu: Math.round((performanceData.reduce((sum, d) => sum + d.cpu, 0) / performanceData.length) * 10) / 10,
    maxCpu: Math.max(...performanceData.map(d => d.cpu)),
    minCpu: Math.min(...performanceData.map(d => d.cpu)),
    avgMemory: Math.round((performanceData.reduce((sum, d) => sum + d.memory, 0) / performanceData.length) * 100) / 100,
    maxMemory: Math.max(...performanceData.map(d => d.memory)),
    minMemory: Math.min(...performanceData.map(d => d.memory)),
    maxConnections: Math.max(...performanceData.map(d => d.connections)),
    minConnections: Math.min(...performanceData.map(d => d.connections)),
    avgConnections: Math.round((performanceData.reduce((sum, d) => sum + d.connections, 0) / performanceData.length) * 10) / 10,
    avgReadIOPS: Math.round((performanceData.reduce((sum, d) => sum + (d.readIOPS || 0), 0) / performanceData.length) * 10) / 10,
    maxReadIOPS: Math.max(...performanceData.map(d => d.readIOPS || 0)),
    avgWriteIOPS: Math.round((performanceData.reduce((sum, d) => sum + (d.writeIOPS || 0), 0) / performanceData.length) * 10) / 10,
    maxWriteIOPS: Math.max(...performanceData.map(d => d.writeIOPS || 0)),
    totalIOPS: Math.round((performanceData.reduce((sum, d) => sum + (d.readIOPS || 0) + (d.writeIOPS || 0), 0) / performanceData.length) * 10) / 10,
    dataPoints: performanceData.length,
    timeRange: performanceData.length > 0 ? `${performanceData[0].name} - ${performanceData[performanceData.length - 1].name}` : 'No data'
  } : {
    avgCpu: 0,
    maxCpu: 0,
    minCpu: 0,
    avgMemory: 0,
    maxMemory: 0,
    minMemory: 0,
    maxConnections: 0,
    minConnections: 0,
    avgConnections: 0,
    avgReadIOPS: 0,
    maxReadIOPS: 0,
    avgWriteIOPS: 0,
    maxWriteIOPS: 0,
    totalIOPS: 0,
    dataPoints: 0,
    timeRange: 'No data'
  }

  return (
    <div className="min-h-screen bg-gray-50/50">
      <div className="w-full max-w-7xl mx-auto px-4 py-8">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">CloudWatch Metrics</h1>
              <p className="text-gray-600 mt-2">
                Real-time AWS CloudWatch metrics for MySQL Aurora cluster
                {metricsData?.metadata && (
                  <span className="block text-sm text-gray-500 mt-1">
                    Cluster: {metricsData.metadata.instanceId} • Last updated: {new Date(metricsData.metadata.lastUpdated).toLocaleString()}
                  </span>
                )}
              </p>
            </div>
            <Button 
              onClick={() => refetchMetrics()} 
              disabled={metricsLoading}
              className="bg-red-600 hover:bg-red-700 text-white rounded-full"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${metricsLoading ? "animate-spin" : ""}`} />
              Refresh Data
            </Button>
          </div>
        </div>

        {/* Error Alert */}
        {metricsError && (
          <Alert className="mb-6 border-red-200 bg-red-50 rounded-xl">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-700">
              Failed to load CloudWatch metrics. Check your AWS credentials and permissions.
            </AlertDescription>
          </Alert>
        )}

        {/* No Data Alert */}
        {!metricsLoading && !metricsError && performanceData.length === 0 && (
          <Alert className="mb-6 border-yellow-200 bg-yellow-50 rounded-xl">
            <Clock className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-700">
              No CloudWatch metrics data available. Ensure your Aurora cluster is configured to publish metrics to CloudWatch.
            </AlertDescription>
          </Alert>
        )}

        {/* Real-time Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="rounded-2xl border-0 shadow-lg">
            <CardHeader className="pb-3">
              <CardDescription className="text-gray-600">Average CPU Usage</CardDescription>
              <CardTitle className="text-3xl font-bold text-red-600">
                {metricsLoading ? "-" : `${stats.avgCpu}%`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-gray-600">
                <TrendingUp className="h-4 w-4 mr-1" />
                Range: {stats.minCpu}% - {stats.maxCpu}%
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-0 shadow-lg">
            <CardHeader className="pb-3">
              <CardDescription className="text-gray-600">Average Memory Usage</CardDescription>
              <CardTitle className="text-3xl font-bold text-blue-600">
                {metricsLoading ? "-" : `${stats.avgMemory} GB`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-gray-600">
                <Database className="h-4 w-4 mr-1" />
                Range: {stats.minMemory} - {stats.maxMemory} GB
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-0 shadow-lg">
            <CardHeader className="pb-3">
              <CardDescription className="text-gray-600">Database Connections</CardDescription>
              <CardTitle className="text-3xl font-bold text-green-600">
                {metricsLoading ? "-" : Math.round(stats.avgConnections)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-gray-600">
                <Activity className="h-4 w-4 mr-1" />
                Range: {stats.minConnections} - {stats.maxConnections}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-0 shadow-lg">
            <CardHeader className="pb-3">
              <CardDescription className="text-gray-600">Average I/O Operations</CardDescription>
              <CardTitle className="text-3xl font-bold text-purple-600">
                {metricsLoading ? "-" : Math.round(stats.totalIOPS)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-gray-600">
                <HardDrive className="h-4 w-4 mr-1" />
                R: {stats.avgReadIOPS} / W: {stats.avgWriteIOPS}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Real-time Performance Charts */}
        <div className="grid gap-6 lg:grid-cols-2 mb-8">
          
          {/* CPU Performance Chart */}
          <Card className="rounded-2xl border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-xl font-bold text-gray-900">CPU Utilization</CardTitle>
              <CardDescription>Real-time CPU usage from CloudWatch</CardDescription>
            </CardHeader>
            <CardContent>
              {metricsLoading ? (
                <div className="h-[300px] flex items-center justify-center">
                  <RefreshCw className="h-8 w-8 animate-spin text-red-600" />
                </div>
              ) : performanceData.length === 0 ? (
                <div className="h-[300px] flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No CPU data available</p>
                    <p className="text-sm">Check CloudWatch configuration</p>
                  </div>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fill: '#64748b' }} />
                    <YAxis tick={{ fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "white",
                        borderColor: "#e2e8f0",
                        borderRadius: "12px",
                        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                      }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="cpu" 
                      stroke="#E53E3E" 
                      fill="#FED7D7" 
                      strokeWidth={2}
                      name="CPU (%)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Memory Performance Chart */}
          <Card className="rounded-2xl border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-xl font-bold text-gray-900">Memory Usage</CardTitle>
              <CardDescription>Available memory from CloudWatch</CardDescription>
            </CardHeader>
            <CardContent>
              {metricsLoading ? (
                <div className="h-[300px] flex items-center justify-center">
                  <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : performanceData.length === 0 ? (
                <div className="h-[300px] flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <Database className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No memory data available</p>
                    <p className="text-sm">Check CloudWatch configuration</p>
                  </div>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fill: '#64748b' }} />
                    <YAxis tick={{ fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "white",
                        borderColor: "#e2e8f0",
                        borderRadius: "12px",
                        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                      }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="memory" 
                      stroke="#3182CE" 
                      fill="#BEE3F8" 
                      strokeWidth={2}
                      name="Memory (GB)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* I/O Performance Chart */}
        <Card className="rounded-2xl border-0 shadow-lg mb-8">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-gray-900">I/O Performance</CardTitle>
            <CardDescription>Read and Write IOPS from CloudWatch</CardDescription>
          </CardHeader>
          <CardContent>
            {metricsLoading ? (
              <div className="h-[300px] flex items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-purple-600" />
              </div>
            ) : performanceData.length === 0 ? (
              <div className="h-[300px] flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <HardDrive className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No I/O data available</p>
                  <p className="text-sm">Check CloudWatch configuration</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={performanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fill: '#64748b' }} />
                  <YAxis tick={{ fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "white",
                      borderColor: "#e2e8f0",
                      borderRadius: "12px",
                      boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                    }}
                  />
                  <Legend />
                  <Area 
                    type="monotone" 
                    dataKey="readIOPS" 
                    stackId="1"
                    stroke="#8B5CF6" 
                    fill="#8B5CF6" 
                    fillOpacity={0.3}
                    strokeWidth={2}
                    name="Read IOPS"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="writeIOPS" 
                    stackId="1"
                    stroke="#EC4899" 
                    fill="#EC4899" 
                    fillOpacity={0.3}
                    strokeWidth={2}
                    name="Write IOPS"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Combined Performance Metrics Chart */}
        <Card className="rounded-2xl border-0 shadow-lg mb-8">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-gray-900">Combined Performance Overview</CardTitle>
            <CardDescription>
              CPU, Memory, and I/O metrics from CloudWatch ({stats.timeRange})
            </CardDescription>
          </CardHeader>
          <CardContent>
            {metricsLoading ? (
              <div className="h-[350px] flex items-center justify-center">
                <RefreshCw className="h-8 w-8 animate-spin text-purple-600" />
              </div>
            ) : performanceData.length === 0 ? (
              <div className="h-[350px] flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No performance data available</p>
                  <p className="text-sm">Check CloudWatch configuration and Aurora metrics publishing</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={350}>
                <AreaChart data={performanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fill: '#64748b' }} />
                  <YAxis tick={{ fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "white",
                      borderColor: "#e2e8f0",
                      borderRadius: "12px",
                      boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                    }}
                  />
                  <Legend />
                  <Area 
                    type="monotone" 
                    dataKey="cpu" 
                    stackId="1" 
                    stroke="#E53E3E" 
                    fill="#E53E3E" 
                    fillOpacity={0.3} 
                    name="CPU %" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="memory" 
                    stackId="2" 
                    stroke="#3182CE" 
                    fill="#3182CE" 
                    fillOpacity={0.3} 
                    name="Memory (GB)" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="readIOPS" 
                    stackId="3" 
                    stroke="#8B5CF6" 
                    fill="#8B5CF6" 
                    fillOpacity={0.3} 
                    name="Read IOPS" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="writeIOPS" 
                    stackId="4" 
                    stroke="#EC4899" 
                    fill="#EC4899" 
                    fillOpacity={0.3} 
                    name="Write IOPS" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* CloudWatch Metrics Summary */}
        <Card className="rounded-2xl border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-gray-900">CloudWatch Metrics Summary</CardTitle>
            <CardDescription>
              Key performance indicators from your Aurora cluster
            </CardDescription>
          </CardHeader>
          <CardContent>
            {performanceData.length === 0 ? (
              <Alert className="border-blue-200 bg-blue-50">
                <Database className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-700">
                  <strong>No CloudWatch Data:</strong> Connect to AWS CloudWatch to view real Aurora metrics. 
                  Ensure your Aurora cluster is configured to publish enhanced monitoring metrics.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center p-4 bg-red-50 rounded-xl">
                  <div className="text-2xl font-bold text-red-600 mb-2">
                    {stats.avgCpu}%
                  </div>
                  <div className="text-sm text-gray-600 mb-1">Average CPU</div>
                  <Badge 
                    variant={stats.avgCpu > 80 ? "destructive" : stats.avgCpu > 60 ? "secondary" : "outline"}
                    className="rounded-full"
                  >
                    {stats.avgCpu > 80 ? "High Usage" : stats.avgCpu > 60 ? "Moderate" : "Normal"}
                  </Badge>
                </div>
                
                <div className="text-center p-4 bg-blue-50 rounded-xl">
                  <div className="text-2xl font-bold text-blue-600 mb-2">
                    {stats.avgMemory} GB
                  </div>
                  <div className="text-sm text-gray-600 mb-1">Available Memory</div>
                  <Badge variant="outline" className="rounded-full">
                    {stats.avgMemory > 0 ? "Active" : "No Data"}
                  </Badge>
                </div>
                
                <div className="text-center p-4 bg-purple-50 rounded-xl">
                  <div className="text-2xl font-bold text-purple-600 mb-2">
                    {Math.round(stats.totalIOPS)}
                  </div>
                  <div className="text-sm text-gray-600 mb-1">Total IOPS</div>
                  <Badge variant="outline" className="rounded-full">
                    R: {stats.maxReadIOPS} / W: {stats.maxWriteIOPS}
                  </Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

