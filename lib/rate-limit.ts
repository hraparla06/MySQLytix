import { NextRequest } from 'next/server';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// In-memory store for rate limiting (use Redis in production)
const rateLimitStore = new Map<string, RateLimitEntry>();

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  message?: string;
}

// Default rate limit: 100 requests per 15 minutes
const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 100,
  message: 'Too many requests, please try again later',
};

export async function rateLimit(
  request: NextRequest,
  config: Partial<RateLimitConfig> = {}
): Promise<{ success: boolean; error?: Response }> {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  
  // Get client identifier (IP address or API key)
  const identifier = getClientIdentifier(request);
  
  if (!identifier) {
    return { success: false, error: new Response('Unable to identify client', { status: 400 }) };
  }

  const now = Date.now();
  const key = `${identifier}:${Math.floor(now / finalConfig.windowMs)}`;
  
  // Clean up expired entries
  cleanupExpiredEntries(now);
  
  const entry = rateLimitStore.get(key);
  
  if (!entry) {
    // First request in this window
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + finalConfig.windowMs,
    });
    return { success: true };
  }
  
  if (entry.count >= finalConfig.maxRequests) {
    // Rate limit exceeded
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    
    return {
      success: false,
      error: new Response(finalConfig.message, {
        status: 429,
        headers: {
          'Retry-After': retryAfter.toString(),
          'X-RateLimit-Limit': finalConfig.maxRequests.toString(),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': new Date(entry.resetTime).toISOString(),
        },
      }),
    };
  }
  
  // Increment counter
  entry.count++;
  rateLimitStore.set(key, entry);
  
  return { success: true };
}

function getClientIdentifier(request: NextRequest): string | null {
  // Try API key first (for authenticated requests)
  const apiKey = request.headers.get('x-api-key');
  if (apiKey) {
    return `api:${apiKey}`;
  }
  
  // Fall back to IP address
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const ip = forwarded?.split(',')[0] || realIp || request.ip;
  
  return ip ? `ip:${ip}` : null;
}

function cleanupExpiredEntries(now: number) {
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
}

// Middleware helper for API routes
export function withRateLimit(config?: Partial<RateLimitConfig>) {
  return async function rateLimitMiddleware(
    request: NextRequest,
    handler: (req: NextRequest) => Promise<Response>
  ): Promise<Response> {
    const rateLimitResult = await rateLimit(request, config);
    
    if (!rateLimitResult.success) {
      return rateLimitResult.error!;
    }
    
    return handler(request);
  };
}
