import type { Metadata, Viewport } from "next";

import { Nav } from "@/components/nav";

import "./globals.css";

export const metadata: Metadata = {
  title: "What's Cooking",
  description: "Dish suggestions from what's actually in the kitchen.",
  appleWebApp: {
    capable: true,
    title: "What's Cooking",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#faf6ef",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
          <main className="flex-1 px-4 pt-6 pb-28">{children}</main>
          <Nav />
        </div>
      </body>
    </html>
  );
}
