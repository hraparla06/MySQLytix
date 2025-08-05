"use client"

import { withPageAuthRequired } from "@auth0/nextjs-auth0"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { RefreshCw, AlertTriangle, TrendingDown, Copy, Database, AlertCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useState } from "react"
import { useIndexAnalysis } from "@/hooks/use-metrics"

function IndexAnalysisPage() {
  const [selectedIndex, setSelectedIndex] = useState<any>(null)
  
  // Use real data from Aurora via the index analysis API
  const { data: indexData, isLoading, error, refetch } = useIndexAnalysis()

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    alert("SQL copied to clipboard!")
  }

  // Calculate summary statistics
  const summaryStats = {
    unused: indexData?.data?.filter(idx => idx.type === 'unused').length || 0,
    duplicate: indexData?.data?.filter(idx => idx.type === 'duplicate').length || 0,
    poorlyExecuted: indexData?.data?.filter(idx => idx.type === 'poorly_performing').length || 0,
    wellOptimized: indexData?.data?.filter(idx => idx.type === 'well_optimized').length || 0,
    totalWastedSpace: indexData?.data?.filter(idx => idx.type === 'unused' || idx.type === 'rarely_used')
      .reduce((total, idx) => {
        const sizeStr = idx.size
        const sizeNum = parseFloat(sizeStr.replace(/[^\d.]/g, ''))
        const multiplier = sizeStr.includes('GB') ? 1024 : sizeStr.includes('KB') ? 0.001 : 1
        return total + (sizeNum * multiplier)
      }, 0) || 0
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 mt-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Index Analysis</h1>
        <p className="text-gray-600">Optimize your database performance by managing indexes efficiently</p>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-red-700">
            {indexData?.message || "Unable to connect to Aurora for index analysis. Check database connectivity."}
          </AlertDescription>
        </Alert>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-600 text-sm font-medium">Unused Indexes</p>
                <p className="text-2xl font-bold text-red-700">{isLoading ? "..." : summaryStats.unused}</p>
                <p className="text-xs text-red-600">{summaryStats.totalWastedSpace.toFixed(0)}MB wasted space</p>
              </div>
              <TrendingDown className="h-8 w-8 text-red-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-yellow-600 text-sm font-medium">Duplicate Indexes</p>
                <p className="text-2xl font-bold text-yellow-700">{isLoading ? "..." : summaryStats.duplicate}</p>
                <p className="text-xs text-yellow-600">Can be optimized</p>
              </div>
              <Copy className="h-8 w-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-orange-600 text-sm font-medium">Poorly Performing</p>
                <p className="text-2xl font-bold text-orange-700">{isLoading ? "..." : summaryStats.poorlyExecuted}</p>
                <p className="text-xs text-orange-600">Needs redesign</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-600 text-sm font-medium">Well Optimized</p>
                <p className="text-2xl font-bold text-green-700">{isLoading ? "..." : summaryStats.wellOptimized}</p>
                <p className="text-xs text-green-600">Performing excellently</p>
              </div>
              <Database className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analysis Table */}
      <Card className="shadow-lg border-0 rounded-2xl">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-xl font-bold text-gray-900">Detailed Index Analysis</CardTitle>
              <CardDescription className="text-gray-600 mt-2">
                Click on any index to view detailed recommendations and SQL commands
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
              {isLoading ? 'Analyzing...' : 'Refresh Analysis'}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader className="bg-gray-50">
                <TableRow>
                  <TableHead className="font-semibold text-gray-700">Index Name</TableHead>
                  <TableHead className="font-semibold text-gray-700">Table</TableHead>
                  <TableHead className="font-semibold text-gray-700">Size</TableHead>
                  <TableHead className="font-semibold text-gray-700">Last Used</TableHead>
                  <TableHead className="font-semibold text-gray-700">Status</TableHead>
                  <TableHead className="font-semibold text-gray-700">Impact Score</TableHead>
                  <TableHead className="font-semibold text-gray-700">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                      Analyzing database indexes...
                    </TableCell>
                  </TableRow>
                ) : (!indexData?.data || indexData.data.length === 0) ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      {indexData?.message || "No indexes found in the database"}
                    </TableCell>
                  </TableRow>
                ) : (
                  indexData.data.map((idx, i) => (
                    <TableRow key={i} className="hover:bg-gray-50 cursor-pointer" onClick={() => setSelectedIndex(idx)}>
                      <TableCell className="font-mono text-xs font-medium">{idx.index}</TableCell>
                      <TableCell className="text-gray-600">{idx.table}</TableCell>
                      <TableCell className="text-gray-600">{idx.size}</TableCell>
                      <TableCell className="text-gray-600">{idx.lastUsed}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            idx.type === "unused" || idx.type === "poorly_performing" ? "destructive" : 
                            idx.type === "duplicate" || idx.type === "rarely_used" ? "secondary" : 
                            idx.type === "well_optimized" ? "outline" : "default"
                          }
                          className="rounded-full"
                        >
                          {idx.type.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${
                            idx.impactScore >= 8 ? 'bg-red-500' : 
                            idx.impactScore >= 6 ? 'bg-yellow-500' : 
                            idx.impactScore >= 4 ? 'bg-orange-500' : 'bg-green-500'
                          }`}></div>
                          <span className="text-sm">{idx.impactScore}/10</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="rounded-full text-xs"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedIndex(idx)
                            }}
                          >
                            View Details
                          </Button>
                          {idx.type !== 'well_optimized' && idx.type !== 'primary_key' && (
                            <Button 
                              variant="default" 
                              size="sm" 
                              className="rounded-full text-xs bg-red-600 hover:bg-red-700"
                              onClick={(e) => {
                                e.stopPropagation()
                                copyToClipboard(idx.recommendation)
                              }}
                            >
                              Copy SQL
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

      {/* Detailed Recommendation Modal/Panel */}
      {selectedIndex && (
        <Card className="mt-8 border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-blue-900">
              Recommendation for {selectedIndex.index}
            </CardTitle>
            <CardDescription className="text-blue-700">
              Detailed analysis and suggested actions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                <div>
                  <p className="font-medium text-blue-900">Table:</p>
                  <p className="text-blue-700">{selectedIndex.table}</p>
                </div>
                <div>
                  <p className="font-medium text-blue-900">Size:</p>
                  <p className="text-blue-700">{selectedIndex.size}</p>
                </div>
                <div>
                  <p className="font-medium text-blue-900">Last Used:</p>
                  <p className="text-blue-700">{selectedIndex.lastUsed}</p>
                </div>
                <div>
                  <p className="font-medium text-blue-900">Impact Score:</p>
                  <p className="text-blue-700">{selectedIndex.impactScore}/10</p>
                </div>
                <div>
                  <p className="font-medium text-blue-900">Columns:</p>
                  <p className="text-blue-700 text-xs font-mono">{selectedIndex.columns || 'N/A'}</p>
                </div>
              </div>
              
              <div>
                <p className="font-medium text-blue-900 mb-2">Analysis & Recommendation:</p>
                <div className="bg-white p-4 rounded-lg border border-blue-200">
                  <pre className="text-sm text-gray-800 whitespace-pre-wrap">{selectedIndex.recommendation}</pre>
                </div>
                <div className="flex gap-2 mt-3">
                  {selectedIndex.type !== 'well_optimized' && selectedIndex.type !== 'primary_key' && (
                    <Button 
                      onClick={() => copyToClipboard(selectedIndex.recommendation)}
                      className="bg-blue-600 hover:bg-blue-700 text-white rounded-full"
                    >
                      Copy SQL
                    </Button>
                  )}
                  <Button 
                    variant="outline"
                    onClick={() => setSelectedIndex(null)}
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
    </div>
  )
}

export default withPageAuthRequired(IndexAnalysisPage)
