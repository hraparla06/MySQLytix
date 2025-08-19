"use client"

import type React from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { useState } from "react"
import { Auth0Provider } from "@auth0/nextjs-auth0"
import { DatabaseProvider } from "@/lib/contexts/database-context"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            refetchInterval: 5 * 60 * 1000, // 5 minutes
          },
        },
      }),
  )

  return (
    <Auth0Provider>
      <QueryClientProvider client={queryClient}>
        <DatabaseProvider>
          {children}
          <ReactQueryDevtools initialIsOpen={false} />
        </DatabaseProvider>
      </QueryClientProvider>
    </Auth0Provider>
  )
}
