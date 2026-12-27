import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "To-do",
  description: "Your tasks, in one place",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
