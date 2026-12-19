"use client"

import dynamic from "next/dynamic"
const DiagnosticTool = dynamic(() => import("@/components/diagnostic-tool").then((mod) => mod.DiagnosticTool), {
  ssr: false,
})

export default function ClientDiagnosticWrapper() {
  return <DiagnosticTool />
}
