import type { Metadata, Viewport } from "next";
import { BrandLoader } from "@/components/loading/BrandLoader";
import { Navbar } from "@/components/navigation/Navbar";
import { BrandTransitionProvider, IntroContent } from "@/components/providers/BrandTransitionProvider";
import { introModeScript } from "@/lib/intro";
import { anekGujaratiBrand, figtree, manrope } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aastha Clinic — Rajkot, Gujarat",
  description: "Aastha Clinic (આસ્થા ક્લીનીક), Rajkot, Gujarat.",
};

export const viewport: Viewport = {
  themeColor: "#faf8f4",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-intro="full"
      suppressHydrationWarning
      className={`${figtree.variable} ${manrope.variable} ${anekGujaratiBrand.variable} antialiased`}
    >
      <head>
        {/* Decides the intro mode before first paint (session + reduced motion). */}
        <script dangerouslySetInnerHTML={{ __html: introModeScript }} />
      </head>
      <body className="min-h-svh font-sans">
        <BrandTransitionProvider>
          <BrandLoader />
          <Navbar />
          <IntroContent>{children}</IntroContent>
        </BrandTransitionProvider>
      </body>
    </html>
  );
}
