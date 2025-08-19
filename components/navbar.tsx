import Link from "next/link";
import { AuthNav } from "./auth-nav";
import { DatabaseSelector } from "./database/database-selector";
import { DatabaseStatus } from "./database/database-status";

export default function Navbar() {
  return (
    <nav className="w-full flex items-center justify-between px-8 py-4 border-b bg-white">
      {/* Left - Logo */}
      <div className="flex items-center">
        <Link href="/" className="flex items-center gap-3">
          <img src="/rocket-logo.svg" alt="Rocket Logo" className="h-14 w-auto" />
          <span className="text-2xl font-bold text-gray-800">MySQlytix</span>
        </Link>
      </div>

      {/* Center - Main Navigation (Organized by workflow) */}
      <div className="hidden md:flex gap-8 text-base font-medium text-gray-700">
        {/* Core Monitoring */}
        <Link href="/" className="hover:text-red-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-red-50">
          Dashboard
        </Link>
        <Link href="/aurora-metrics" className="hover:text-red-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-red-50">
          CloudWatch Metrics
        </Link>
        
        {/* Analysis Tools */}
        <Link href="/query-analysis" className="hover:text-red-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-red-50">
          Query Analysis
        </Link>
        <Link href="/index-analysis" className="hover:text-red-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-red-50">
          Index Analysis
        </Link>

        {/* Alerts */}
        <Link href="/alerts" className="hover:text-red-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-red-50">
          Alerts
        </Link>
        
        {/* Data Management */}
        <Link href="/s3-exports" className="hover:text-red-600 transition-colors duration-200 px-3 py-2 rounded-lg hover:bg-red-50">
          S3 Exports
        </Link>
      </div>

      {/* Right - Database Selector, System Status & User Actions */}
      <div className="flex items-center gap-4">
        {/* Database Selector */}
        <div className="hidden lg:flex items-center gap-3 px-4 py-2 border rounded-lg bg-gray-50">
          <DatabaseSelector />
        </div>
        
        {/* Database Status - Mobile responsive */}
        <div className="hidden md:block">
          <DatabaseStatus />
        </div>
        
        {/* User Authentication - All the way to the right */}
        <AuthNav />
      </div>
    </nav>
  );
}
