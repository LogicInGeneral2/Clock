"use client"
import { useEffect } from "react"

export default function ClientLogger() {
  useEffect(() => {
    // Save console methods
    const originalLog = console.log
    const originalWarn = console.warn
    const originalError = console.error

    // Format complex objects into strings
    const formatArgs = (args: any[]) => 
      args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')

    // Send to API
    const sendLog = (level: string, message: string) => {
      fetch('/api/logger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level, message }),
      }).catch(() => {}) // Catch network errors silently to avoid infinite loops
    }

    // Override methods
    console.log = (...args) => {
      originalLog(...args)
      sendLog("info", formatArgs(args))
    }
    console.warn = (...args) => {
      originalWarn(...args)
      sendLog("warn", formatArgs(args))
    }
    console.error = (...args) => {
      originalError(...args)
      sendLog("error", formatArgs(args))
    }

    // Catch unhandled React/Window crashes
    const handleUncaughtError = (event: ErrorEvent) => {
      sendLog("fatal", `Uncaught Error: ${event.error?.stack || event.message}`)
    }
    window.addEventListener("error", handleUncaughtError)

    return () => {
      // Restore on cleanup
      console.log = originalLog
      console.warn = originalWarn
      console.error = originalError
      window.removeEventListener("error", handleUncaughtError)
    }
  }, [])

  return null
}