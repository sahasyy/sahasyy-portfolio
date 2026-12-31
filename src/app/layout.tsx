import type { Metadata, Viewport } from "next";
import "./globals.css";
import DevFeedback from "./DevFeedback";

const description = "I study computer science at UT Dallas and build things with machine learning.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.sahassharma.com"),
  title: { default: "Sahas · Engineer", template: "%s · Sahas" },
  description,
  openGraph: { type: "website", url: "/", title: "Sahas Sharma · Engineer", description },
  twitter: { card: "summary", title: "Sahas Sharma · Engineer", description },
};

export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0b0c13" }] };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
        <DevFeedback />
      </body>
    </html>
  );
}
