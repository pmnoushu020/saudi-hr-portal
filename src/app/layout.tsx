import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saudi HR Portal — Employee Master, Vacation Plan & Store Operations",
  description:
    "Complete Saudi Arabia HR module with Employee Master, Iqama/Passport/Qiwa/GOSI compliance, 2026 Vacation Plan, and dynamic Store & Department Swaps.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-[#f6f7f9] text-slate-900">
        {children}
      </body>
    </html>
  );
}
