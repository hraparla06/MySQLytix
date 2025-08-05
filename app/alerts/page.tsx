// app/alerts/page.tsx
'use client'
import { withPageAuthRequired } from '@auth0/nextjs-auth0'
import { AlertManager } from '@/components/alerts/alert-manager'

function AlertsPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <AlertManager />
    </div>
  )
}

export default withPageAuthRequired(AlertsPage)
