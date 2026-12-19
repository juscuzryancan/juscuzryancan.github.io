"use client"

import { useState, useEffect, useRef } from "react"

interface PerformanceMetrics {
  fps: number
  memory?: {
    usedJSHeapSize: number
    totalJSHeapSize: number
    jsHeapSizeLimit: number
  }
  loadTime: number
  resourceCount: number
  domNodes: number
  renderTime: number
}

export function usePerformanceMonitor(enabled = true) {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    fps: 0,
    memory: undefined,
    loadTime: 0,
    resourceCount: 0,
    domNodes: 0,
    renderTime: 0,
  })

  const frameCountRef = useRef(0)
  const lastTimeRef = useRef(performance.now())
  const animationFrameRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(performance.now())
  const renderStartTimeRef = useRef<number>(performance.now())
  useEffect(() => {
    if (!enabled) return

    const calculateFPS = () => {
      const now = performance.now()
      frameCountRef.current += 1
      if (now - lastTimeRef.current >= 1000) {
        const fps = Math.round((frameCountRef.current * 1000) / (now - lastTimeRef.current))
        let memory
        if (performance && (performance as any).memory) {
          const memoryInfo = (performance as any).memory
          memory = {
            usedJSHeapSize: memoryInfo.usedJSHeapSize,
            totalJSHeapSize: memoryInfo.totalJSHeapSize,
            jsHeapSizeLimit: memoryInfo.jsHeapSizeLimit,
          }
        }
        const domNodes = document.querySelectorAll("*").length
        const resourceCount = performance.getEntriesByType("resource").length
        const loadTime = performance.now() - startTimeRef.current
        const renderTime = performance.now() - renderStartTimeRef.current

        setMetrics({
          fps,
          memory,
          loadTime,
          resourceCount,
          domNodes,
          renderTime,
        })

        frameCountRef.current = 0
        lastTimeRef.current = now
      }

      animationFrameRef.current = requestAnimationFrame(calculateFPS)
    }

    animationFrameRef.current = requestAnimationFrame(calculateFPS)

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [enabled])

  return metrics
}
