import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { AuthGate } from "@/components/AuthGate";
import { MessagingProvider } from "@/components/messaging/MessagingProvider";
import { ServiceWorker } from "@/components/ServiceWorker";
import { DirectApi } from "@/components/DirectApi";
import { OnboardingTour } from "@/components/OnboardingTour";
import { UpdateNotice } from "@/components/UpdateNotice";
import { ClickTracker } from "@/components/ClickTracker";
import { CountryGate } from "@/components/CountryGate";
import { themeScript } from "@/lib/theme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MsgMart — Chat-to-Shop",
  description:
    "Browse products, compare real market prices, and track orders inside conversational chat threads.",
};

export const viewport: Viewport = {
  themeColor: "#0d1326",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
      // The saved theme is applied by the script below, before React starts.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col app-backdrop text-shade-100">
        <div className="flex-1 flex flex-col">
          <DirectApi />
          <CountryGate>
            <MessagingProvider>
              <Suspense>
                <AuthGate>{children}</AuthGate>
              </Suspense>
            </MessagingProvider>
          </CountryGate>
        </div>
        <ServiceWorker />
        <ClickTracker />
        <OnboardingTour />
        <UpdateNotice />
      </body>
    </html>
  );
}