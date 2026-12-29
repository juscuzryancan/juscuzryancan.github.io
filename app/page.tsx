import type { Metadata } from "next"
import BasicPage from "@/components/basic-page"
import SiteContent from "@/components/site-content"
import { DESCRIPTION, experiences, GITHUB, LINKEDIN, SITE } from "@/lib/content"

const NAME = "Ryan Riley Puzon"
const CARD = { url: `${SITE}/social-card.jpg`, width: 1200, height: 630, alt: `${NAME}, software engineer` }

export const metadata: Metadata = {
  // Tells search engines this page, not /text/, is the main one.
  alternates: { canonical: `${SITE}/` },
  // The card shown when a link to the site is shared.
  openGraph: { type: "website", url: `${SITE}/`, siteName: NAME, title: `${NAME} | Software Engineer`, description: DESCRIPTION, images: [CARD] },
  twitter: { card: "summary_large_image", images: [CARD] },
}

// Who the site is about, for search engines (https://schema.org/Person).
const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: NAME,
  url: `${SITE}/`,
  image: `${SITE}/pfp-small.webp`,
  description: DESCRIPTION,
  jobTitle: experiences[0].title,
  worksFor: { "@type": "Organization", name: experiences[0].company },
  address: { "@type": "PostalAddress", addressRegion: "CA", addressCountry: "US" },
  sameAs: [GITHUB, LINKEDIN],
}

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />
      <SiteContent>
        <BasicPage />
      </SiteContent>
    </>
  )
}
