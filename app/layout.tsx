import type React from "react";
import type { Metadata } from "next";
import "./globals.css";
import { ThreeDProvider } from "@/components/three-d-provider";
import { SceneHost } from "@/components/scene-host";
import { DESCRIPTION } from "@/lib/content";
import { mono } from "@/components/steel";
import { VIEW_SCRIPT } from "@/lib/view";
import ClientDiagnosticWrapper from "@/components/client-diagnostic-wrapper";

export const metadata: Metadata = {
  title: "Ryan Riley Puzon | Software Engineer",
  description: DESCRIPTION,
  icons: "/ryfav.PNG",
};

// Keep the basic page from flashing up before the 3D site replaces it. Gives up after 2.5s.
const DECIDING_CSS =
  "html,html body{background:#0a0c0d}html.deciding body{visibility:hidden}html.deciding .still{display:none}";
const DECIDING = `(function(){try{if(matchMedia("(prefers-reduced-motion: reduce), (max-height: 32em)").matches)return;var c=document.documentElement.classList;c.add("deciding");setTimeout(function(){c.remove("deciding")},2500)}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The script below adds a class to <html> before React starts.
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <style>{DECIDING_CSS}</style>
        <script dangerouslySetInnerHTML={{ __html: VIEW_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: DECIDING }} />
      </head>
      {/* Browser extensions such as Grammarly add attributes to <body>. */}
      <body className={mono.className} suppressHydrationWarning>
        <ThreeDProvider>
          <SceneHost>{children}</SceneHost>
        </ThreeDProvider>
        {process.env.NODE_ENV === "development" && <ClientDiagnosticWrapper />}
      </body>
    </html>
  );
}
