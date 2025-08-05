"use client"

import { withPageAuthRequired } from "@auth0/nextjs-auth0"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { RefreshCw, Clock, TrendingUp, Zap, Eye, AlertCircle, MoreHorizontal, Search, Lightbulb, Copy } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useState } from "react"
import { useSlowQueries } from "@/hooks/use-metrics"
import { OptimizationModal } from "@/components/query-optimizer/optimization-modal"

// Helper function to generate query recommendations
function generateQueryRecommendation(query: string, rowsExamined: number): { recommendation: string, suggestedIndex: string, impact: string } {
  const lowerQuery = query.toLowerCase()
  
  if (lowerQuery.includes('select *')) {
    return {
      recommendation: "Avoid SELECT * and specify only needed columns",
      suggestedIndex: "-- Optimize column selection first",
      impact: "Medium"
    }
  }
  
  if (lowerQuery.includes('like') && lowerQuery.includes('%')) {
    return {
      recommendation: "Consider full-text search for wildcard queries",
      suggestedIndex: "-- ADD FULLTEXT INDEX if searching text fields",
      impact: "High"
    }
  }
  
  if (rowsExamined > 100000) {
    return {
      recommendation: "High row examination count - add appropriate indexes",
      suggestedIndex: "-- Analyze EXPLAIN plan and add indexes on WHERE/JOIN conditions",
      impact: "High"
    }
  }
  
  if (lowerQuery.includes('order by')) {
    return {
      recommendation: "Consider adding index for ORDER BY optimization",
      suggestedIndex: "-- CREATE INDEX on ORDER BY columns",
      impact: "Medium"
    }
  }
  
  return {
    recommendation: "Query appears optimized",
    suggestedIndex: "-- No index changes needed",
    impact: "Low"
  }
}

function QueryAnalysisPage() {
  const [selectedQuery, setSelectedQuery] = useState<any>(null)
  const [optimizationModalOpen, setOptimizationModalOpen] = useState(false)
  const [queryToOptimize, setQueryToOptimize] = useState<any>(null)
  const { data: slowQueriesData, isLoading, error, refetch } = useSlowQueries()
  
  // Transform slow queries data for display
  const queryData = slowQueriesData?.data?.map((query, index) => ({
    id: index + 1,
    query: query.query,
    executionTime: query.time,
    maxTime: query.maxTime,
    rowsExamined: query.rowsExamined,
    rowsReturned: 0, // Not available in Performance Schema summary
    database: query.db,
    frequency: query.executions,
    lastSeen: query.lastSeen,
    status: query.status,
    lockTime: query.lockTime,
    ...generateQueryRecommendation(query.query, query.rowsExamined)
  })) || []

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    alert("SQL copied to clipboard!")
  }

  const handleOptimizeQuery = (query: any) => {
    setQueryToOptimize(query)
    setOptimizationModalOpen(true)
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 mt-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Query Analysis</h1>
        <p className="text-gray-600">Identify and optimize slow-performing database queries</p>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-red-700">
            {slowQueriesData?.message || "Unable to connect to Aurora Performance Schema via debug API. Check database connectivity and SSM tunnel."}
          </AlertDescription>
        </Alert>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-600 text-sm font-medium">Slow Queries</p>
                <p className="text-2xl font-bold text-red-700">{isLoading ? "..." : queryData.length}</p>
                <p className="text-xs text-red-600">Active & Recent</p>
              </div>
              <Clock className="h-8 w-8 text-red-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-orange-600 text-sm font-medium">High Impact</p>
                <p className="text-2xl font-bold text-orange-700">
                  {isLoading ? "..." : queryData.filter(q => q.impact === 'High').length}
                </p>
                <p className="text-xs text-orange-600">Need optimization</p>
              </div>
              <TrendingUp className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-yellow-600 text-sm font-medium">Running Queries</p>
                <p className="text-2xl font-bold text-yellow-700">
                  {isLoading ? "..." : queryData.filter(q => q.status === 'running').length}
                </p>
                <p className="text-xs text-yellow-600">Currently executing</p>
              </div>
              <Zap className="h-8 w-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-600 text-sm font-medium">Avg Exec Time</p>
                <p className="text-2xl font-bold text-blue-700">
                  {isLoading ? "..." : 
                    queryData.length > 0 
                      ? `${(queryData.reduce((sum, q) => sum + parseFloat(q.executionTime.replace('s', '')), 0) / queryData.length).toFixed(1)}s`
                      : '0s'
                  }
                </p>
                <p className="text-xs text-blue-600">Per query</p>
              </div>
              <Eye className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Query Analysis Table */}
      <Card className="shadow-lg border-0 rounded-2xl">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-xl font-bold text-gray-900">Slow Query Analysis</CardTitle>
              <CardDescription className="text-gray-600 mt-2">
                Click on any query to view detailed optimization recommendations
              </CardDescription>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              className="rounded-full"
              onClick={() => refetch()}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              {isLoading ? 'Loading...' : 'Refresh Analysis'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader className="bg-gray-50">
                <TableRow>
                  <TableHead className="font-semibold text-gray-700">Query Pattern</TableHead>
                  <TableHead className="font-semibold text-gray-700">Execution Time</TableHead>
                  <TableHead className="font-semibold text-gray-700">Rows Examined</TableHead>
                  <TableHead className="font-semibold text-gray-700">Frequency</TableHead>
                  <TableHead className="font-semibold text-gray-700">Database</TableHead>
                  <TableHead className="font-semibold text-gray-700">Impact</TableHead>
                  <TableHead className="font-semibold text-gray-700">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                      Loading query analysis...
                    </TableCell>
                  </TableRow>
                ) : queryData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      {slowQueriesData?.message || "No slow queries found in the last 2 hours"}
                    </TableCell>
                  </TableRow>
                ) : (
                  queryData.map((query, i) => (
                    <TableRow key={i} className="hover:bg-gray-50 cursor-pointer" onClick={() => setSelectedQuery(query)}>
                      <TableCell className="font-mono text-xs max-w-md" title={query.query}>
                        <div className="truncate max-w-sm">
                          {query.query.length > 80 ? `${query.query.substring(0, 80)}...` : query.query}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge 
                            variant={parseFloat(query.executionTime.replace('s', '')) > 2 ? "destructive" : "secondary"}
                            className="rounded-full"
                          >
                            {query.executionTime}
                          </Badge>
                          {query.status === 'running' && (
                            <Badge variant="destructive" className="rounded-full text-xs">
                              RUNNING
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-gray-600">{query.rowsExamined.toLocaleString()}</TableCell>
                      <TableCell className="text-gray-600">{query.frequency}</TableCell>
                      <TableCell className="text-gray-600">{query.database}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            query.impact === "High" ? "destructive" : 
                            query.impact === "Medium" ? "secondary" : "outline"
                          }
                          className="rounded-full"
                        >
                          {query.impact}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="rounded-full text-xs h-8 w-8 p-0"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedQuery(query)
                              }}
                            >
                              <Search className="h-4 w-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                handleOptimizeQuery(query)
                              }}
                            >
                              <Lightbulb className="h-4 w-4 mr-2" />
                              EXPLAIN & Optimize
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Query Analysis Panel */}
      {selectedQuery && (
        <Card className="mt-8 border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-blue-900">
              Query Optimization Recommendation
            </CardTitle>
            <CardDescription className="text-blue-700">
              Detailed analysis and performance improvements for query #{selectedQuery.id}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Query Details */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="font-medium text-blue-900">Execution Time:</p>
                  <p className="text-blue-700">{selectedQuery.executionTime}</p>
                </div>
                <div>
                  <p className="font-medium text-blue-900">Rows Examined:</p>
                  <p className="text-blue-700">{selectedQuery.rowsExamined.toLocaleString()}</p>
                </div>
                <div>
                  <p className="font-medium text-blue-900">Frequency:</p>
                  <p className="text-blue-700">{selectedQuery.frequency}/min</p>
                </div>
                <div>
                  <p className="font-medium text-blue-900">Database:</p>
                  <p className="text-blue-700">{selectedQuery.database}</p>
                </div>
              </div>

              {/* Original Query */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-blue-900">Original Query:</p>
                  <Button 
                    onClick={() => copyToClipboard(selectedQuery.query)}
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy SQL
                  </Button>
                </div>
                <div className="bg-white p-4 rounded-lg border border-blue-200 max-h-80 overflow-y-auto min-h-32">
                  <pre className="text-sm text-gray-800 whitespace-pre-wrap font-mono leading-relaxed break-words">{selectedQuery.query}</pre>
                </div>
              </div>

              {/* Recommendation */}
              <div>
                <p className="font-medium text-blue-900 mb-2">Optimization Recommendation:</p>
                <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                  <p className="text-sm text-yellow-800">{selectedQuery.recommendation}</p>
                </div>
              </div>
              
              {/* Suggested Index */}
              <div>
                <p className="font-medium text-blue-900 mb-2">Suggested Index:</p>
                <div className="bg-white p-4 rounded-lg border border-blue-200">
                  <pre className="text-sm text-gray-800 whitespace-pre-wrap">{selectedQuery.suggestedIndex}</pre>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button 
                    onClick={() => copyToClipboard(selectedQuery.suggestedIndex)}
                    className="bg-blue-600 hover:bg-blue-700 text-white rounded-full"
                  >
                    Copy Index SQL
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => setSelectedQuery(null)}
                    className="rounded-full"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* EXPLAIN Optimization Modal */}
      {queryToOptimize && (
        <OptimizationModal
          isOpen={optimizationModalOpen}
          onClose={() => {
            setOptimizationModalOpen(false)
            setQueryToOptimize(null)
          }}
          query={queryToOptimize}
        />
      )}
    </div>
  )
}

export default withPageAuthRequired(QueryAnalysisPage)
