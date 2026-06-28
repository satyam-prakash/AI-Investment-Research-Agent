import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Investment Research Agent | Institutional-Grade Analysis",
  description: "Automated institutional-grade equity analysis using LangGraph.js directed workflows and Google Gemini 2.5 Flash models.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
