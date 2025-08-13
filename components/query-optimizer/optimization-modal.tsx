"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Copy, AlertTriangle, CheckCircle, XCircle, Clock, Zap, Database, TrendingUp, Brain, Sparkles } from "lucide-react"
import { useExplainAnalysis } from "@/hooks/use-explain-analysis"
import { useAIOptimization, useAIStatus } from "@/hooks/use-ai-optimization"
import { useState, useEffect } from "react"

interface OptimizationModalProps {
  isOpen: boolean
  onClose: () => void
  query: {
    id: number
    query: string
    database: string
    executionTime: string
    rowsExamined: number
    frequency: number
  }
}

export function OptimizationModal({ isOpen, onClose, query }: OptimizationModalProps) {
  const explainMutation = useExplainAnalysis()
  const aiOptimization = useAIOptimization()
  const aiStatus = useAIStatus()
  const [copiedText, setCopiedText] = useState<string | null>(null)
  const [showAIAnalysis, setShowAIAnalysis] = useState(false)

  // Auto-analyze when modal opens
  useEffect(() => {
    if (isOpen && query) {
      explainMutation.mutate({
        query: query.query,
        database: query.database
      })
    }
  }, [isOpen, query])

  // Trigger AI analysis when explain data is available and AI is enabled
  useEffect(() => {
    if (explainMutation.data?.data && aiStatus.data?.status === 'healthy' && !aiOptimization.data && !aiOptimization.isPending) {
      handleAIAnalysis()
    }
  }, [explainMutation.data, aiStatus.data])

  const handleAIAnalysis = async () => {
    if (!explainMutation.data?.data) return

    try {
      await aiOptimization.mutateAsync({
        query: query.query,
        explainPlan: explainMutation.data.data.explainResult || [],
        context: {
          database: query.database,
          executionTime: query.executionTime,
          rowsExamined: query.rowsExamined,
          frequency: query.frequency
        }
      })
      setShowAIAnalysis(true)
    } catch (error) {
      console.error('AI analysis failed:', error)
    }
  }

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedText(label)
      setTimeout(() => setCopiedText(null), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-200'
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'ALL': return 'bg-red-100 text-red-800'
      case 'index': return 'bg-green-100 text-green-800'
      case 'range': return 'bg-yellow-100 text-yellow-800'
      case 'ref': return 'bg-blue-100 text-blue-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPerformanceScoreColor = (score: number) => {
    if (score >= 85) return 'text-green-600 bg-green-50 border-green-200'
    if (score >= 70) return 'text-yellow-600 bg-yellow-50 border-yellow-200'
    if (score >= 40) return 'text-orange-600 bg-orange-50 border-orange-200'
    return 'text-red-600 bg-red-50 border-red-200'
  }

  const analysisData = explainMutation.data?.data

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Query Optimization Analysis
          </DialogTitle>
          <DialogDescription>
            EXPLAIN plan analysis and optimization recommendations for query #{query.id}
          </DialogDescription>
        </DialogHeader>

        {explainMutation.isPending && (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">Analyzing query performance...</span>
          </div>
        )}

        {explainMutation.error && (
          <Alert className="border-red-200 bg-red-50">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-red-700">
              Analysis failed: {explainMutation.error.message}
            </AlertDescription>
          </Alert>
        )}

        {analysisData && (
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="explain">EXPLAIN Plan</TabsTrigger>
              <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
              <TabsTrigger value="impact">Impact Analysis</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              {/* Performance Score */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Performance Score
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4">
                    <div className={`text-4xl font-bold px-4 py-2 rounded-lg border ${getPerformanceScoreColor(analysisData.performanceScore)}`}>
                      {analysisData.performanceScore}/100
                    </div>
                    <div className="flex-1">
                      <div className="text-sm text-gray-600 mb-2">Performance Rating</div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${
                            analysisData.performanceScore >= 85 ? 'bg-green-500' :
                            analysisData.performanceScore >= 70 ? 'bg-yellow-500' :
                            analysisData.performanceScore >= 40 ? 'bg-orange-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${analysisData.performanceScore}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Query Details */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Clock className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">Execution Time</span>
                    </div>
                    <div className="text-xl font-bold">{query.executionTime}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Database className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">Rows Examined</span>
                    </div>
                    <div className="text-xl font-bold">{query.rowsExamined.toLocaleString()}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Zap className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">Frequency</span>
                    </div>
                    <div className="text-xl font-bold">{query.frequency}/min</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 text-sm">
                      <AlertTriangle className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">Issues Found</span>
                    </div>
                    <div className="text-xl font-bold">{analysisData.issues.length}</div>
                  </CardContent>
                </Card>
              </div>

              {/* Issues Summary */}
              {analysisData.issues.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-red-700">Performance Issues Detected</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {analysisData.issues.map((issue, index) => (
                        <li key={index} className="flex items-center gap-2 text-sm">
                          <XCircle className="h-4 w-4 text-red-500" />
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="explain" className="space-y-4">
              {/* EXPLAIN Methodology */}
              <Alert className="border-blue-200 bg-blue-50">
                <Database className="h-4 w-4" />
                <AlertDescription className="text-blue-700">
                  <strong>EXPLAIN Analysis Methodology:</strong> This follows the standard MySQL optimization process - 
                  run EXPLAIN to see the execution plan, identify issues like full table scans (type: ALL) and filesort operations, 
                  then create indexes to optimize performance. Key indicators: type should be 'ref' or 'range' instead of 'ALL', 
                  and avoid 'Using filesort' in the Extra column.
                </AlertDescription>
              </Alert>

              <Card>
                <CardHeader>
                  <CardTitle>EXPLAIN Plan Details</CardTitle>
                  <CardDescription>
                    Detailed execution plan showing how MySQL processes the query. 
                    {analysisData.analyzedQuery !== query.query && " (Using working example query for demonstration)"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gray-50">
                          <TableHead>ID</TableHead>
                          <TableHead>Select Type</TableHead>
                          <TableHead>Table</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Key</TableHead>
                          <TableHead>Rows</TableHead>
                          <TableHead>Extra</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysisData.explainResult.map((row, index) => (
                          <TableRow key={index}>
                            <TableCell>{row.id}</TableCell>
                            <TableCell>{row.select_type}</TableCell>
                            <TableCell className="font-mono">{row.table}</TableCell>
                            <TableCell>
                              <Badge className={getTypeColor(row.type)}>
                                {row.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {row.key || <span className="text-gray-400">None</span>}
                            </TableCell>
                            <TableCell>
                              <Badge variant={row.rows > 10000 ? "destructive" : "outline"}>
                                {row.rows.toLocaleString()}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs">
                              {row.Extra || <span className="text-gray-400">-</span>}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="recommendations" className="space-y-4">
              {/* AI Analysis Section */}
              {aiStatus.data?.status === 'healthy' && (
                <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-blue-50">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2 text-purple-700">
                        <Brain className="h-5 w-5" />
                        AI-Enhanced Analysis
                        {aiOptimization.isPending && <Sparkles className="h-4 w-4 animate-pulse text-purple-500" />}
                      </CardTitle>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-purple-600 border-purple-300">
                          {aiStatus.data.model}
                        </Badge>
                        {!aiOptimization.isPending && !aiOptimization.data && (
                          <Button
                            size="sm"
                            onClick={handleAIAnalysis}
                            className="bg-purple-600 hover:bg-purple-700"
                          >
                            <Brain className="h-4 w-4 mr-2" />
                            Analyze with AI
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {aiOptimization.isPending && (
                      <div className="flex items-center gap-3 py-4">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                        <span className="text-purple-700">AI is analyzing your query for optimization opportunities...</span>
                      </div>
                    )}

                    {aiOptimization.error && (
                      <Alert className="border-orange-200 bg-orange-50">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="text-orange-700">
                          AI analysis failed: {aiOptimization.error.message}. Showing rule-based recommendations below.
                        </AlertDescription>
                      </Alert>
                    )}

                    {aiOptimization.data && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between p-3 bg-white rounded-lg border">
                          <div>
                            <div className="text-sm font-medium text-gray-900">AI Performance Assessment</div>
                            <div className="text-sm text-gray-600">Claude Sonnet 4 analysis completed</div>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-bold text-purple-600">
                              {aiOptimization.data.performanceScore}/100
                            </div>
                            <div className="text-xs text-gray-500">Performance Score</div>
                          </div>
                        </div>

                        {aiOptimization.data.optimizedQuery && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <strong className="text-purple-700">AI-Optimized Query:</strong>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => copyToClipboard(aiOptimization.data.optimizedQuery!, 'ai-optimized-query')}
                                className="text-xs"
                              >
                                <Copy className="h-3 w-3 mr-1" />
                                {copiedText === 'ai-optimized-query' ? 'Copied!' : 'Copy Query'}
                              </Button>
                            </div>
                            <div className="bg-purple-50 p-3 rounded border font-mono text-sm">
                              <pre className="whitespace-pre-wrap">{aiOptimization.data.optimizedQuery}</pre>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div className="text-center p-3 bg-white rounded border">
                            <div className="font-medium text-green-600">{aiOptimization.data.estimatedImprovements.executionTime}</div>
                            <div className="text-gray-600">Speed Improvement</div>
                          </div>
                          <div className="text-center p-3 bg-white rounded border">
                            <div className="font-medium text-blue-600">{aiOptimization.data.estimatedImprovements.resourceUsage}</div>
                            <div className="text-gray-600">Resource Reduction</div>
                          </div>
                          <div className="text-center p-3 bg-white rounded border">
                            <div className="font-medium text-purple-600">{aiOptimization.data.estimatedImprovements.scalability}</div>
                            <div className="text-gray-600">Scalability</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* AI Recommendations */}
              {aiOptimization.data?.recommendations && aiOptimization.data.recommendations.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-purple-700 flex items-center gap-2">
                    <Sparkles className="h-5 w-5" />
                    AI-Generated Recommendations
                  </h3>
                  {aiOptimization.data.recommendations.map((rec, index) => (
                    <Card key={rec.id} className={`border-l-4 border-l-purple-500 bg-gradient-to-r from-purple-50 to-white`}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg flex items-center gap-2">
                            {rec.severity === 'critical' && <XCircle className="h-5 w-5 text-red-600" />}
                            {rec.severity === 'high' && <AlertTriangle className="h-5 w-5 text-orange-600" />}
                            {rec.severity === 'medium' && <Clock className="h-5 w-5 text-yellow-600" />}
                            {rec.severity === 'low' && <CheckCircle className="h-5 w-5 text-blue-600" />}
                            {rec.title}
                          </CardTitle>
                          <div className="flex items-center gap-2">
                            <Badge className={getSeverityColor(rec.severity)}>
                              {rec.severity.toUpperCase()}
                            </Badge>
                            <Badge variant="outline" className="text-purple-600">
                              {rec.type.toUpperCase()}
                            </Badge>
                            <Badge variant="outline" className="text-purple-600 border-purple-300">
                              Confidence: {rec.confidence}%
                            </Badge>
                          </div>
                        </div>
                        <CardDescription>{rec.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <strong>Expected Improvement:</strong> {rec.expectedImprovement}
                        </div>
                        <div>
                          <strong>Business Impact:</strong> {rec.businessImpact}
                        </div>
                        <div className="text-sm text-gray-600">
                          <strong>AI Reasoning:</strong>
                          <pre className="whitespace-pre-wrap mt-2 text-sm bg-gray-50 p-3 rounded border">{rec.reasoning}</pre>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span><strong>Implementation Effort:</strong> <Badge variant="outline">{rec.implementationEffort}</Badge></span>
                          <span><strong>Risk Level:</strong> <Badge variant="outline">{rec.riskLevel}</Badge></span>
                        </div>
                        {rec.sqlCommand && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <strong>Recommended SQL:</strong>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => copyToClipboard(rec.sqlCommand!, `ai-sql-${index}`)}
                                className="text-xs"
                              >
                                <Copy className="h-3 w-3 mr-1" />
                                {copiedText === `ai-sql-${index}` ? 'Copied!' : 'Copy SQL'}
                              </Button>
                            </div>
                            <div className="bg-purple-50 p-3 rounded border font-mono text-sm">
                              {rec.sqlCommand}
                            </div>
                          </div>
                        )}
                        {rec.optimizedQuery && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <strong>Optimized Query:</strong>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => copyToClipboard(rec.optimizedQuery!, `ai-query-${index}`)}
                                className="text-xs"
                              >
                                <Copy className="h-3 w-3 mr-1" />
                                {copiedText === `ai-query-${index}` ? 'Copied!' : 'Copy Query'}
                              </Button>
                            </div>
                            <div className="bg-purple-50 p-3 rounded border font-mono text-sm">
                              <pre className="whitespace-pre-wrap">{rec.optimizedQuery}</pre>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Separator */}
              {aiOptimization.data?.recommendations && aiOptimization.data.recommendations.length > 0 && analysisData.recommendations.length > 0 && (
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-gray-300" />
                  </div>
                  <div className="relative flex justify-center text-sm">
                    <span className="bg-white px-3 text-gray-500">Rule-Based Analysis</span>
                  </div>
                </div>
              )}

              {/* Existing Rule-Based Recommendations */}
              {analysisData.recommendations.map((rec, index) => (
                <Card key={index} className={`border-l-4 ${getSeverityColor(rec.severity)} border-l-current`}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg flex items-center gap-2">
                        {rec.severity === 'critical' && <XCircle className="h-5 w-5 text-red-600" />}
                        {rec.severity === 'high' && <AlertTriangle className="h-5 w-5 text-orange-600" />}
                        {rec.severity === 'medium' && <Clock className="h-5 w-5 text-yellow-600" />}
                        {rec.severity === 'low' && <CheckCircle className="h-5 w-5 text-blue-600" />}
                        {rec.title}
                      </CardTitle>
                      <Badge className={getSeverityColor(rec.severity)}>
                        {rec.severity.toUpperCase()}
                      </Badge>
                    </div>
                    <CardDescription>{rec.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <strong>Expected Improvement:</strong> {rec.expectedImprovement}
                    </div>
                    <div className="text-sm text-gray-600">
                      <strong>Why this matters:</strong> {rec.reasoning}
                    </div>
                    {rec.suggestedIndex && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <strong>Suggested Index:</strong>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyToClipboard(rec.suggestedIndex!, `index-${index}`)}
                            className="text-xs"
                          >
                            <Copy className="h-3 w-3 mr-1" />
                            {copiedText === `index-${index}` ? 'Copied!' : 'Copy SQL'}
                          </Button>
                        </div>
                        <div className="bg-gray-50 p-3 rounded border font-mono text-sm">
                          {rec.suggestedIndex}
                        </div>
                      </div>
                    )}
                    {rec.sqlCommand && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <strong>SQL Command:</strong>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyToClipboard(rec.sqlCommand!, `sql-${index}`)}
                            className="text-xs"
                          >
                            <Copy className="h-3 w-3 mr-1" />
                            {copiedText === `sql-${index}` ? 'Copied!' : 'Copy SQL'}
                          </Button>
                        </div>
                        <div className="bg-gray-50 p-3 rounded border font-mono text-sm">
                          {rec.sqlCommand}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}

              {analysisData.recommendations.length === 0 && (
                <Card>
                  <CardContent className="p-8 text-center">
                    <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Query is Well Optimized</h3>
                    <p className="text-gray-600">No significant performance improvements were identified for this query.</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="impact" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-green-700">Rows Examined Reduction</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-800">
                      {analysisData.estimatedImpact.rowsExaminedReduction}
                    </div>
                    <p className="text-sm text-gray-600 mt-2">
                      Expected reduction in rows scanned
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-blue-700">Speed Improvement</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-blue-800">
                      {analysisData.estimatedImpact.expectedSpeedImprovement}
                    </div>
                    <p className="text-sm text-gray-600 mt-2">
                      Expected query execution time reduction
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-purple-700">Index Size Impact</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-purple-800">
                      {analysisData.estimatedImpact.indexSizeImpact}
                    </div>
                    <p className="text-sm text-gray-600 mt-2">
                      Additional storage required for indexes
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Query Analysis */}
              <div className="space-y-4">
                {/* Original Query */}
                <Card>
                  <CardHeader>
                    <CardTitle>Original Query</CardTitle>
                    <CardDescription>The slow query identified from your database logs</CardDescription>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyToClipboard(query.query, 'original-query')}
                      >
                        <Copy className="h-4 w-4 mr-2" />
                        {copiedText === 'original-query' ? 'Copied!' : 'Copy Query'}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-gray-50 p-4 rounded border font-mono text-sm">
                      <pre className="whitespace-pre-wrap">{query.query}</pre>
                    </div>
                  </CardContent>
                </Card>

                {/* Analyzed Query (if different) */}
                {analysisData.analyzedQuery && analysisData.analyzedQuery !== query.query && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Analyzed Query</CardTitle>
                      <CardDescription>
                        Working example query used for EXPLAIN analysis (original tables not accessible)
                      </CardDescription>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyToClipboard(analysisData.analyzedQuery!, 'analyzed-query')}
                        >
                          <Copy className="h-4 w-4 mr-2" />
                          {copiedText === 'analyzed-query' ? 'Copied!' : 'Copy Query'}
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-blue-50 p-4 rounded border font-mono text-sm">
                        <pre className="whitespace-pre-wrap">{analysisData.analyzedQuery}</pre>
                      </div>
                      <Alert className="mt-3 border-blue-200 bg-blue-50">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="text-blue-700">
                          <strong>Note:</strong> Since the original tables aren't accessible, we've created a similar query pattern 
                          using available system tables to demonstrate the EXPLAIN analysis methodology. 
                          The optimization principles and recommendations apply to your original query.
                        </AlertDescription>
                      </Alert>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          </Tabs>
        )}

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {analysisData && (
            <Button 
              onClick={() => {
                const report = `-- MySQL Query Optimization Report
-- Generated: ${new Date().toLocaleString()}
-- Query ID: ${query.id}
-- Performance Score: ${analysisData.performanceScore}/100

-- ORIGINAL QUERY:
${query.query}

-- PERFORMANCE ISSUES:
${analysisData.issues.map(issue => `-- - ${issue}`).join('\n')}

-- RECOMMENDATIONS:
${analysisData.recommendations.map((rec, i) => 
  `-- ${i + 1}. ${rec.title} (${rec.severity.toUpperCase()})
--    ${rec.description}
--    Expected: ${rec.expectedImprovement}
${rec.suggestedIndex ? `\n${rec.suggestedIndex}` : ''}
${rec.sqlCommand ? `\n${rec.sqlCommand}` : ''}`
).join('\n\n')}

-- ESTIMATED IMPACT:
-- Rows Examined Reduction: ${analysisData.estimatedImpact.rowsExaminedReduction}
-- Speed Improvement: ${analysisData.estimatedImpact.expectedSpeedImprovement}
-- Index Size Impact: ${analysisData.estimatedImpact.indexSizeImpact}`
                
                copyToClipboard(report, 'full-report')
              }}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Copy className="h-4 w-4 mr-2" />
              {copiedText === 'full-report' ? 'Copied!' : 'Copy Full Report'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
