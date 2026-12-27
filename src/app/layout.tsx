import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Onward", template: "%s · Onward" },
  description: "Keep your tasks moving",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
