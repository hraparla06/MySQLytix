import { type NextRequest, NextResponse } from "next/server"
import { auth0 } from "@/lib/auth0"
import { rateLimit } from '@/lib/rate-limit'
import { apiCache, generateMetricsCacheKey, CACHE_CONFIGS } from '@/lib/cache'
import { logger, logRequest, logAwsOperation } from '@/lib/logger'

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    // Get session following official Auth0 documentation pattern
    const session = await auth0.getSession();
    
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Apply rate limiting
    const rateLimitResult = await rateLimit(request, {
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 15, // 15 requests per 15 minutes - index analysis is expensive
    })

    if (!rateLimitResult.success) {
      logRequest(request, { statusCode: 429, duration: Date.now() - startTime })
      return rateLimitResult.error!
    }

    const { searchParams } = new URL(request.url)
    const query = searchParams.get("query") || "index_usage"
    const timeRange = searchParams.get("timeRange") || "24h"

    // Generate cache key
    const cacheKey = generateMetricsCacheKey('opensearch', { query, timeRange })

    // Use caching for expensive OpenSearch queries
    const cachedData = await apiCache.get(
      cacheKey,
      async () => {
        logger.info('Fetching index analysis from OpenSearch', { query, timeRange })
        
        // Check if OpenSearch credentials are configured
        if (!process.env.OPENSEARCH_ENDPOINT || !process.env.OPENSEARCH_USERNAME) {
          logger.warn('No OpenSearch connection configured')
          return {
            success: true,
            data: [],
            metadata: {
              query,
              totalIndexes: 0,
              lastAnalyzed: new Date().toISOString(),
              message: "No OpenSearch connection configured. Set up OpenSearch to view index analysis."
            },
          }
        }

        try {
          // OpenSearch query for index usage analysis
          const opensearchQuery = {
            query: {
              range: {
                "@timestamp": {
                  gte: `now-${timeRange}`,
                  lte: "now",
                },
              },
            },
            aggs: {
              unused_indexes: {
                terms: {
                  field: "index_name.keyword",
                  size: 10,
                },
                aggs: {
                  usage_count: {
                    sum: {
                      field: "usage_count",
                    },
                  },
                },
              },
            },
          }

          // TODO: Implement actual OpenSearch query
          // This would typically use OpenSearch client to query the cluster
          /*
          const opensearchClient = new OpenSearchClient({
            node: process.env.OPENSEARCH_ENDPOINT,
            auth: {
              username: process.env.OPENSEARCH_USERNAME,
              password: process.env.OPENSEARCH_PASSWORD,
            }
          });
          
          const response = await opensearchClient.search({
            index: 'mysql-index-usage',
            body: opensearchQuery
          });
          */

          const duration = Date.now() - startTime
          logAwsOperation('opensearch', 'search', true, duration)

          // For now, return empty data until OpenSearch is configured
          return {
            success: true,
            data: [],
            metadata: {
              query,
              totalIndexes: 0,
              lastAnalyzed: new Date().toISOString(),
              message: "OpenSearch query functionality not yet implemented. Connect to OpenSearch cluster to analyze index usage."
            },
          }
        } catch (opensearchError) {
          const duration = Date.now() - startTime
          logAwsOperation('opensearch', 'search', false, duration, opensearchError as Error)
          throw opensearchError
        }
      },
      CACHE_CONFIGS.INDEX_ANALYSIS
    )

    const duration = Date.now() - startTime
    logRequest(request, { statusCode: 200, duration })

    return NextResponse.json(cachedData)
  } catch (error) {
    const duration = Date.now() - startTime
    logger.error('OpenSearch API error', error as Error, { 
      query: new URL(request.url).searchParams.get("query")
    })
    logRequest(request, { statusCode: 500, duration, error: error as Error })
    
    return NextResponse.json({
      success: false,
      data: [],
      metadata: {
        totalIndexes: 0,
        lastAnalyzed: new Date().toISOString(),
        error: "Failed to connect to OpenSearch"
      }
    }, { status: 500 })
  }
}
