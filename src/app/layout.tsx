import type { Metadata, Viewport } from "next";
import "./globals.css";

const description = "Sahas Sharma builds at the intersection of machine learning, research, and people. Computer science at UT Dallas; machine learning at T-Mobile and Colossal Biosciences.";

export const metadata: Metadata = {
  metadataBase: new URL("https://sahassharma.com"),
  title: { default: "Sahas · Engineer", template: "%s · Sahas" },
  description,
  openGraph: { type: "website", url: "/", title: "Sahas Sharma · Engineer", description, siteName: "Sahas Sharma" },
  twitter: { card: "summary", title: "Sahas Sharma · Engineer", description },
};

export const viewport: Viewport = { themeColor: "#0A0C10" };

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
