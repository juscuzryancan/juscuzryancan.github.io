// The look shared by the 3D site, the basic page and the 404.

import { JetBrains_Mono } from "next/font/google"

export const mono = JetBrains_Mono({ subsets: ["latin"], display: "swap" })

export const DIM = "text-[#98a095]"
export const LINK = "border-b border-[#5c6359] pb-0.5 transition-colors hover:border-[#d9a441] hover:text-[#d9a441]"

export function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-8 text-3xl font-medium tracking-tight md:text-5xl">{children}</h2>
}
