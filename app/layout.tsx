import './globals.css'; // <-- This is the missing link!
import React from 'react';

export const metadata = {
  title: 'My AI Editor',
  description: 'A custom AI writing workspace',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#0d0d0f] text-white/90">
        {children}
      </body>
    </html>
  );
}