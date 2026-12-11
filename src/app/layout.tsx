import type { Metadata } from 'next'
import './globals.css'
import { StudioProvider } from '@/lib/store'
import { Shell } from '@/components/Shell'

export const metadata: Metadata = {
  title: 'Somssi — the studio manager for one-person ateliers',
  description:
    'Somssi reads a buyer’s enquiry, prices it from the studio’s own cost ledger, and writes the proposal in the buyer’s language. Built on AWS Amplify Gen 3.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StudioProvider>
          <Shell>{children}</Shell>
        </StudioProvider>
      </body>
    </html>
  )
}
