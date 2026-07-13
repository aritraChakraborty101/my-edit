import './globals.css';
import React from 'react';
import { ThemeProvider } from '../components/ThemeProvider';

export const metadata = {
  title: 'MyEdit – AI Writing Workspace',
  description: 'A polished rich text editor powered by Tiptap',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}