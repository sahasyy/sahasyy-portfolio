import type { Metadata, Viewport } from "next";
import "./globals.css";
import DevFeedback from "./DevFeedback";

const description = "Sahas Sharma builds at the intersection of machine learning, research, and people. Computer science at UT Dallas; machine learning at T-Mobile and Colossal Biosciences.";

export const metadata: Metadata = {
  metadataBase: new URL("https://sahassharma.com"),
  title: { default: "Sahas · Engineer", template: "%s · Sahas" },
  description,
  openGraph: { type: "website", url: "/", title: "Sahas Sharma · Engineer", description, siteName: "Sahas Sharma" },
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
