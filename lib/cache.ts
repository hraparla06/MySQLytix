import { NextRequest } from 'next/server';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
  etag?: string;
}

// In-memory cache (use Redis in production)
const memoryCache = new Map<string, CacheEntry<any>>();

export interface CacheConfig {
  ttl: number; // Time to live in milliseconds
  staleWhileRevalidate?: boolean; // Return stale data while fetching fresh data
  tags?: string[]; // Cache tags for invalidation
}

// Default cache settings for different data types
export const CACHE_CONFIGS = {
  CLOUDWATCH_METRICS: { ttl: 5 * 60 * 1000 }, // 5 minutes
  SLOW_QUERIES: { ttl: 2 * 60 * 1000 }, // 2 minutes
  INDEX_ANALYSIS: { ttl: 30 * 60 * 1000 }, // 30 minutes
  S3_EXPORTS: { ttl: 10 * 60 * 1000 }, // 10 minutes
  DB_SCHEMA: { ttl: 60 * 60 * 1000 }, // 1 hour
} as const;

export class ApiCache {
  private cache: Map<string, CacheEntry<any>>;

  constructor() {
    this.cache = memoryCache;
  }

  /**
   * Get cached data or execute function if cache miss
   */
  async get<T>(
    key: string,
    fetchFn: () => Promise<T>,
    config: CacheConfig
  ): Promise<T> {
    const entry = this.cache.get(key);
    const now = Date.now();

    // Cache hit and not expired
    if (entry && entry.expiresAt > now) {
      return entry.data;
    }

    // Cache miss or expired - fetch fresh data
    try {
      const data = await fetchFn();
      
      this.set(key, data, config);
      
      return data;
    } catch (error) {
      // If we have stale data and staleWhileRevalidate is enabled, return it
      if (entry && config.staleWhileRevalidate) {
        // Optionally trigger background refresh
        this.refreshInBackground(key, fetchFn, config);
        return entry.data;
      }
      
      throw error;
    }
  }

  /**
   * Set cache entry
   */
  set<T>(key: string, data: T, config: CacheConfig): void {
    const expiresAt = Date.now() + config.ttl;
    
    this.cache.set(key, {
      data,
      expiresAt,
      etag: this.generateETag(data),
    });

    // Clean up expired entries periodically
    this.cleanupExpired();
  }

  /**
   * Get cache entry if exists and not expired
   */
  getEntry<T>(key: string): CacheEntry<T> | null {
    const entry = this.cache.get(key);
    
    if (!entry || entry.expiresAt <= Date.now()) {
      return null;
    }
    
    return entry;
  }

  /**
   * Invalidate cache by key or tags
   */
  invalidate(keyOrPattern: string | RegExp): void {
    if (typeof keyOrPattern === 'string') {
      this.cache.delete(keyOrPattern);
    } else {
      // Pattern-based invalidation
      for (const key of this.cache.keys()) {
        if (keyOrPattern.test(key)) {
          this.cache.delete(key);
        }
      }
    }
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }

  private generateETag(data: any): string {
    // Simple ETag generation (use crypto.createHash in production)
    return Buffer.from(JSON.stringify(data)).toString('base64').slice(0, 16);
  }

  private async refreshInBackground<T>(
    key: string,
    fetchFn: () => Promise<T>,
    config: CacheConfig
  ): Promise<void> {
    try {
      const data = await fetchFn();
      this.set(key, data, config);
    } catch (error) {
      console.error(`Background refresh failed for key ${key}:`, error);
    }
  }

  private cleanupExpired(): void {
    const now = Date.now();
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
  }
}

// Global cache instance
export const apiCache = new ApiCache();

/**
 * Cache decorator for API route handlers
 */
export function withCache<T>(
  keyGenerator: (req: NextRequest) => string,
  config: CacheConfig
) {
  return function cacheDecorator(
    handler: (req: NextRequest) => Promise<Response>
  ) {
    return async function cachedHandler(req: NextRequest): Promise<Response> {
      const cacheKey = keyGenerator(req);
      
      // Check for conditional requests (ETag)
      const ifNoneMatch = req.headers.get('if-none-match');
      const cachedEntry = apiCache.getEntry(cacheKey);
      
      if (cachedEntry && ifNoneMatch === cachedEntry.etag) {
        return new Response(null, { 
          status: 304,
          headers: {
            'Cache-Control': `max-age=${Math.floor(config.ttl / 1000)}`,
            'ETag': cachedEntry.etag!,
          },
        });
      }

      try {
        const data = await apiCache.get(
          cacheKey,
          async () => {
            const response = await handler(req);
            return response.json();
          },
          config
        );

        const entry = apiCache.getEntry(cacheKey);
        
        return new Response(JSON.stringify(data), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': `max-age=${Math.floor(config.ttl / 1000)}`,
            ...(entry?.etag && { 'ETag': entry.etag }),
          },
        });
      } catch (error) {
        console.error(`Cache handler error for key ${cacheKey}:`, error);
        return handler(req);
      }
    };
  };
}

/**
 * Generate cache key for metrics endpoints
 */
export function generateMetricsCacheKey(
  endpoint: string,
  params: Record<string, any> = {}
): string {
  const sortedParams = Object.keys(params)
    .sort()
    .map(key => `${key}:${params[key]}`)
    .join('|');
    
  return `metrics:${endpoint}:${sortedParams}`;
}
