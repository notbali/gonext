import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { TopNav } from "@/components/TopNav";
import { RouteTransition } from "@/components/RouteTransition";
import { ToastProvider } from "@/components/ToastProvider";
import { AmbientGrain } from "@/components/AmbientGrain";
import { FaviconController } from "@/components/FaviconController";
import { BootSequence } from "@/components/BootSequence";
import { SeasonProvider } from "@/components/SeasonProvider";
import { getSeason } from "@/lib/season";
import { getScheduleData } from "@/lib/schedule-data";
import { getFaviconSignals } from "@/lib/favicon-data";
import { appViewport } from "@/lib/viewport";
import { THEME_INIT_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

// Display face for the public landing page (logo and headlines).
const dragz = localFont({
  src: "./fonts/62DRAGZ.otf",
  variable: "--font-dragz",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GO//NEXT — Premier Scheduler",
  description: "Team availability scheduling for VALORANT Premier teams.",
};

export const viewport: Viewport = appViewport;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const session = await auth();

  const today = new Date();
  const schedule = session?.teamId ? await getScheduleData(session.teamId, today, today, db, 1) : null;
  const faviconSignals = schedule && session?.teammateId
    ? getFaviconSignals(schedule, session.teammateId)
    : null;
  const season = getSeason(today);

  return (
    <html
      lang="en"
      data-season={season ?? undefined}
      className={`${inter.variable} ${jetbrainsMono.variable} ${dragz.variable} h-full`}
      // The theme script below sets data-theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans antialiased">
        <SeasonProvider season={season}>
          <BootSequence />
          <AmbientGrain season={season} />
          {(faviconSignals || season) && (
            <FaviconController
              hasUnsetDays={faviconSignals?.hasUnsetDays ?? false}
              nearestMatchDate={faviconSignals?.nearestMatchDate ?? null}
              season={season}
            />
          )}
          <ToastProvider>
            {/* Signed-out visitors get the landing page's own nav, or a gate with its own sign-in. */}
            {session?.user && (
              <TopNav
                isSignedIn
                userName={session.user.name}
                userImage={session.user.image}
                isAdmin={session.isAdmin ?? false}
              />
            )}
            <RouteTransition>{children}</RouteTransition>
          </ToastProvider>
        </SeasonProvider>
      </body>
    </html>
  );
}
