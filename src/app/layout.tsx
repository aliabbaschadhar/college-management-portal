import type { Metadata } from 'next'
import { ClerkProvider } from '@clerk/nextjs'
import localFont from 'next/font/local'
import { ThemeProvider } from '@/lib/theme-provider'
import { AuthCacheBoundary } from '@/components/AuthCacheBoundary'
import './globals.css'

// Self-hosted so production builds never fetch Google Fonts at build time.
// next/font/google has no fetch timeout in production, which can hang a build
// on hosts that block egress to fonts.googleapis.com / fonts.gstatic.com.
const outfit = localFont({
  src: './fonts/Outfit-Variable.woff2',
  weight: '100 900',
  variable: '--font-outfit',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'College Management Portal',
  description:
    'A centralized web-based platform to streamline administrative and academic tasks for students, faculty, and administrators.',
  icons: {
    icon: '/collegelogo.png',
    shortcut: '/collegelogo.png',
    apple: '/collegelogo.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: 'var(--brand-primary)',
          colorTextOnPrimaryBackground: 'var(--primary-foreground)',
          colorBackground: 'var(--background)',
          colorText: 'var(--foreground)',
          colorInputBackground: 'var(--background)',
          colorInputText: 'var(--foreground)',
          borderRadius: '0px',
        },
        elements: {
          card: 'rounded-none border-2 border-border shadow-[4px_4px_0px_0px_var(--border)] bg-card text-card-foreground',
          formButtonPrimary: 'rounded-none border-2 border-border shadow-[2px_2px_0px_0px_var(--border)] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0 transition-all bg-primary text-primary-foreground',
          formFieldInput: 'rounded-none border-2 border-border focus:ring-0 focus:border-primary bg-background text-foreground',
        }
      }}
    >
      <html lang="en" suppressHydrationWarning>
        <body
          className={`${outfit.variable} font-sans antialiased`}
        >
          <ThemeProvider
            attribute="class"
            defaultTheme="light"
            enableSystem={false}
            disableTransitionOnChange={false}
          >
            <AuthCacheBoundary />
            {children}
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  )
}