"use client"

import JourneyPage from "@/components/journey-page"
import { useThreeD } from "@/components/three-d-provider"

/** The 3D site, or the ordinary page (children) in basic mode and in the exported HTML. */
export default function SiteContent({ children }: { children: React.ReactNode }) {
  const { enabled } = useThreeD()
  return enabled ? <JourneyPage /> : children
}
