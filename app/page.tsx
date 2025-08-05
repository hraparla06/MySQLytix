"use client"

import { withPageAuthRequired } from "@auth0/nextjs-auth0"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Circle, MoreHorizontal, RefreshCw, AlertTriangle } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useCloudWatchMetrics, useSlowQueries, useIndexAnalysis } from "@/hooks/use-metrics"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ErrorBoundary, MetricsErrorFallback } from "@/components/error-boundary"

function DashboardPage() {
  const {
    data: metricsData,
    isLoading: metricsLoading,
    error: metricsError,
    refetch: refetchMetrics,
  } = useCloudWatchMetrics()
  const { data: slowQueriesData, isLoading: queriesLoading, error: queriesError } = useSlowQueries()
  const { data: indexData, isLoading: indexLoading, error: indexError } = useIndexAnalysis()

  const performanceData = metricsData?.data || []
  const slowQueries = slowQueriesData?.data || []
  const unusedIndexes = indexData?.data || []

  return (
    <>
      {/* Hero Section */}
      <div className="w-full max-w-7xl mx-auto mt-8 px-4">
        <div className="rounded-3xl bg-gradient-to-br from-gray-50 to-gray-100 p-8 md:p-12 flex flex-col lg:flex-row gap-8 items-center shadow-lg border border-gray-200">
          <div className="flex-1 flex flex-col gap-6">
            <span className="inline-block text-sm font-semibold text-red-600 bg-red-50 rounded-full px-4 py-2 w-fit">
              MySQL Aurora Monitoring
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-gray-900 leading-tight">
              Monitor your MySQL Aurora databases
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <Link href="/aurora-metrics" className="rounded-2xl border border-gray-200 bg-white p-6 text-left hover:shadow-md transition-shadow cursor-pointer group">
                <div className="text-2xl font-bold text-red-600 mb-2 group-hover:text-red-700">CloudWatch Metrics</div>
                <div className="text-xs text-gray-500">View CPU, memory, and connection metrics</div>
              </Link>
              <Link href="/query-analysis" className="rounded-2xl border border-gray-200 bg-white p-6 text-left hover:shadow-md transition-shadow cursor-pointer group">
                <div className="text-2xl font-bold text-blue-600 mb-2 group-hover:text-blue-700">Query Analysis</div>
                <div className="text-xs text-gray-500">Analyze slow queries and execution plans</div>
              </Link>
              <Link href="/index-analysis" className="rounded-2xl border border-gray-200 bg-white p-6 text-left hover:shadow-md transition-shadow cursor-pointer group">
                <div className="text-2xl font-bold text-green-600 mb-2 group-hover:text-green-700">Index Analysis</div>
                <div className="text-xs text-gray-500">Find unused indexes and duplicates</div>
              </Link>
              <Link href="/s3-exports" className="rounded-2xl border border-gray-200 bg-white p-6 text-left hover:shadow-md transition-shadow cursor-pointer group">
                <div className="text-2xl font-bold text-purple-600 mb-2 group-hover:text-purple-700">S3 Exports</div>
                <div className="text-xs text-gray-500">Export snapshots and manage backups</div>
              </Link>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <div className="rounded-3xl overflow-hidden w-full max-w-md bg-gradient-to-br from-red-50 to-red-100 p-8 flex items-center justify-center shadow-inner">
              <img src="/rocket-logo.svg" alt="Rocket Logo" className="object-contain w-full h-full max-h-40" />
            </div>
          </div>
        </div>
      </div>

      {/* Dashboard Cards */}
      <div className="w-full max-w-7xl mx-auto px-4 mt-12">
        <div className="grid gap-6 md:gap-8 lg:grid-cols-2 xl:grid-cols-3">
          {/* Performance Metrics Chart */}
          <ErrorBoundary fallback={MetricsErrorFallback}>
            <Card className="xl:col-span-3 shadow-lg border-0 rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div>
                <CardTitle className="text-2xl font-bold text-gray-900">CloudWatch Performance Overview</CardTitle>
                <CardDescription className="text-gray-600 mt-2">
                  Real-time AWS CloudWatch metrics from your MySQL Aurora cluster
                  {metricsData?.metadata && (
                    <span className="block text-xs text-gray-500 mt-1">
                      Cluster: {metricsData.metadata.instanceId} | Last updated:{" "}
                      {new Date(metricsData.metadata.lastUpdated).toLocaleTimeString()}
                    </span>
                  )}
                </CardDescription>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => refetchMetrics()} 
                disabled={metricsLoading}
                className="rounded-full border-gray-200 hover:bg-gray-50"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${metricsLoading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </CardHeader>
            <CardContent className="pt-6">
              {metricsError && (
                <Alert className="mb-6 border-red-200 bg-red-50 rounded-xl">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-700">
                    Failed to load CloudWatch metrics. Check your AWS credentials and permissions.
                  </AlertDescription>
                </Alert>
              )}

              {metricsLoading ? (
                <div className="h-[350px] flex items-center justify-center">
                  <RefreshCw className="h-8 w-8 animate-spin text-red-600" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={performanceData}>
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
                    <Bar dataKey="cpu" fill="#E53E3E" name="CPU (%)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="memory" fill="#3182CE" name="Memory (GB)" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="connections" fill="#38A169" name="Connections" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
          </ErrorBoundary>

          {/* Slow Query Analysis */}
          <ErrorBoundary fallback={MetricsErrorFallback}>
            <Card className="xl:col-span-2 shadow-lg border-0 rounded-2xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-bold text-gray-900">Real-Time Query Analysis</CardTitle>
              <CardDescription className="text-gray-600 mt-2">
                Monitor live query performance with Aurora Performance Schema integration
                {slowQueriesData?.metadata && (
                  <span className="block text-xs text-blue-600 mt-1">
                    Active: {slowQueriesData.metadata.activeQueries || 0} | 
                    Historical: {slowQueriesData.metadata.historicalQueries || 0} | 
                    Updated: {new Date(slowQueriesData.metadata.lastUpdated).toLocaleTimeString()}
                  </span>
                )}
                {slowQueriesData?.message && (
                  <span className="block text-xs text-yellow-600 mt-1">{slowQueriesData.message}</span>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              {queriesError && (
                <Alert className="mb-6 border-yellow-200 bg-yellow-50 rounded-xl">
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription className="text-yellow-700">Failed to load slow queries. Database connection required for Performance Schema access.</AlertDescription>
                </Alert>
              )}

              {queriesLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-red-600" />
                </div>
              ) : (
                <div className="rounded-xl border border-gray-200 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-gray-50">
                      <TableRow>
                        <TableHead className="font-semibold text-gray-700">Query Pattern</TableHead>
                        <TableHead className="font-semibold text-gray-700">Status</TableHead>
                        <TableHead className="font-semibold text-gray-700">Execution Time</TableHead>
                        <TableHead className="font-semibold text-gray-700">Rows Examined</TableHead>
                        <TableHead className="font-semibold text-gray-700">Database</TableHead>
                        <TableHead className="font-semibold text-gray-700">Optimization</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {slowQueries.map((q, i) => (
                        <TableRow key={i} className="hover:bg-gray-50">
                          <TableCell className="font-mono text-xs truncate max-w-xs" title={q.query}>
                            {q.query}
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={q.status === 'running' ? "destructive" : "secondary"}
                              className="rounded-full"
                            >
                              {q.status === 'running' ? '🔄 Running' : '✓ Completed'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <Badge 
                                variant={Number.parseFloat(q.time) > 2 ? "destructive" : "secondary"}
                                className="rounded-full text-xs mb-1"
                              >
                                Avg: {q.time}
                              </Badge>
                              {q.maxTime && q.maxTime !== q.time && (
                                <Badge variant="outline" className="rounded-full text-xs">
                                  Max: {q.maxTime}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-gray-600">
                              <div>{q.rowsExamined?.toLocaleString()}</div>
                              {q.executions && q.executions > 1 && (
                                <div className="text-xs text-gray-500">
                                  {q.executions} executions
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-gray-600">{q.db}</TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-full hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200"
                                onClick={() => alert(`Query Optimization Recommendations:\n\n1. Add missing indexes for WHERE clauses\n2. Optimize JOIN conditions\n3. Consider query rewriting\n4. Review data types and conversions\n\nEstimated improvement: 60-80% faster execution`)}
                              >
                                View Recommendations
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-full hover:bg-green-50 hover:text-green-600 hover:border-green-200"
                                onClick={() => alert(`Suggested Index:\n\nCREATE INDEX idx_optimized_${i+1} ON ${q.db}.table_name (column1, column2);\n\nThis index will improve query performance by providing direct access paths.`)}
                              >
                                Get Index SQL
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
          </ErrorBoundary>

          {/* Index Analysis */}
          <ErrorBoundary fallback={MetricsErrorFallback}>
            <Card className="xl:col-span-2 shadow-lg border-0 rounded-2xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-bold text-gray-900">Index Analysis</CardTitle>
              <CardDescription className="text-gray-600 mt-2">
                Optimize database performance with smart index recommendations
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              {/* Summary boxes - Only show if we have data */}
              {unusedIndexes.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                  <div className="flex items-center justify-between p-4 bg-red-50 rounded-2xl border border-red-100">
                    <div>
                      <p className="font-semibold text-red-900">Unused Indexes</p>
                      <p className="text-sm text-red-600">{unusedIndexes.filter(idx => idx.type === 'unused').length} indexes found</p>
                    </div>
                    <Badge variant="destructive" className="rounded-full">Action Needed</Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-yellow-50 rounded-2xl border border-yellow-100">
                    <div>
                      <p className="font-semibold text-yellow-900">Duplicate Indexes</p>
                      <p className="text-sm text-yellow-600">{unusedIndexes.filter(idx => idx.type === 'duplicate').length} duplicates found</p>
                    </div>
                    <Badge variant="secondary" className="rounded-full">Review</Badge>
                  </div>
                </div>
              ) : (
                <div className="mb-8 p-4 bg-gray-50 rounded-2xl border border-gray-200">
                  <p className="text-gray-600 text-center">
                    Index analysis requires direct database connection. Configure Aurora network access to view index recommendations.
                  </p>
                </div>
              )}

              {/* Detailed index table */}
              {indexError && (
                <Alert className="mb-6 border-yellow-200 bg-yellow-50 rounded-xl">
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription className="text-yellow-700">Failed to load index analysis. Database connection required for real-time index recommendations.</AlertDescription>
                </Alert>
              )}

              {indexLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-red-600" />
                </div>
              ) : (
                <div className="rounded-xl border border-gray-200 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-gray-50">
                      <TableRow>
                        <TableHead className="font-semibold text-gray-700">Index Name</TableHead>
                        <TableHead className="font-semibold text-gray-700">Table</TableHead>
                        <TableHead className="font-semibold text-gray-700">Size</TableHead>
                        <TableHead className="font-semibold text-gray-700">Status</TableHead>
                        <TableHead className="font-semibold text-gray-700">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unusedIndexes.map((idx, i) => (
                        <TableRow key={i} className="hover:bg-gray-50">
                          <TableCell className="font-mono text-xs font-medium">{idx.index}</TableCell>
                          <TableCell className="text-gray-600">{idx.table}</TableCell>
                          <TableCell className="text-gray-600">{idx.size}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                idx.type === "unused" ? "destructive" : idx.type === "duplicate" ? "secondary" : "outline"
                              }
                              className="rounded-full"
                            >
                              {idx.type.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-full text-xs hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200"
                                onClick={() => alert(`Recommendation for ${idx.index}:\n\n${
                                  idx.type === 'unused' 
                                    ? `DROP INDEX ${idx.index} ON ${idx.table};\n\nThis index hasn't been used in queries for the past 30 days. Removing it will:\n• Reduce storage by ${idx.size}\n• Improve INSERT/UPDATE performance\n• Reduce maintenance overhead`
                                    : idx.type === 'duplicate'
                                    ? `Consider dropping this duplicate index:\nDROP INDEX ${idx.index} ON ${idx.table};\n\nAnother index covers the same columns. Removing this will:\n• Free up ${idx.size} of storage\n• Reduce index maintenance overhead`
                                    : `This index has performance issues and may need optimization.`
                                }`)}
                              >
                                View Details
                              </Button>
                              <Button 
                                variant="destructive" 
                                size="sm" 
                                className="rounded-full text-xs"
                                onClick={() => alert(`Execute this SQL to implement the recommendation:\n\nDROP INDEX ${idx.index} ON ${idx.table};\n\n⚠️ Warning: Always test in a development environment first!`)}
                              >
                                Get SQL
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
          </ErrorBoundary>

          {/* User Management */}
          <Card className="xl:col-span-3 shadow-lg border-0 rounded-2xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-bold text-gray-900">User Management</CardTitle>
              <CardDescription className="text-gray-600 mt-2">Manage user access and roles with Auth0 integration</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="rounded-xl border border-gray-200 overflow-hidden">
                <Table>
                  <TableHeader className="bg-gray-50">
                    <TableRow>
                      <TableHead className="font-semibold text-gray-700">User</TableHead>
                      <TableHead className="font-semibold text-gray-700">Role</TableHead>
                      <TableHead className="font-semibold text-gray-700">Status</TableHead>
                      <TableHead className="font-semibold text-gray-700">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow className="hover:bg-gray-50">
                      <TableCell>
                        <div className="font-medium text-gray-900">Admin User</div>
                        <div className="text-sm text-gray-500">admin@myapp.com</div>
                      </TableCell>
                      <TableCell>
                        <Badge className="rounded-full bg-red-100 text-red-800">Admin</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 rounded-full">
                          <Circle className="mr-2 h-2 w-2 fill-current" />
                          Active
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="hover:bg-gray-100 rounded-full">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="rounded-xl shadow-lg">
                            <DropdownMenuItem>Edit</DropdownMenuItem>
                            <DropdownMenuItem>Revoke Access</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

export default withPageAuthRequired(DashboardPage)
