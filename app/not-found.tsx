import type { Metadata } from "next"
import AlertPage from "@/components/alert-page"

export const metadata: Metadata = { title: "404 | Ryan Riley Puzon" }

export default function NotFound() {
  return <AlertPage />
}
