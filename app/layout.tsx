export const metadata = {
  title: "Part Finder Agent",
  description: "Search multiple websites for part names and numbers",
};

import "./globals.css";
import React from "react";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="container">
          <header className="header">
            <h1>Part Finder Agent</h1>
          </header>
          <main>{children}</main>
          <footer className="footer">
            <span>Built for fast multi-site part search</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
