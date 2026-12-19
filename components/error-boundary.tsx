"use client"

import { Component, type ReactNode } from "react"

type Props = { children: ReactNode; fallback: ReactNode }

/** Shows `fallback` if anything inside it crashes. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.error("Error caught by ErrorBoundary:", error)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
