import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Excel Copilot — Formula & Cleanup Assistant",
  description:
    "AI-powered Excel Formula & Cleanup Copilot. Upload spreadsheets, clean data, generate formulas, and detect anomalies with intelligent automation.",
  keywords: [
    "Excel",
    "Copilot",
    "Data Cleanup",
    "Formula Generator",
    "Data Analysis",
    "AI",
    "Spreadsheet",
  ],
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>📊</text></svg>",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground arctic-gradient min-h-screen`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
