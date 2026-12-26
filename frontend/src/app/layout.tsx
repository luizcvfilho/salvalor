import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource-variable/inter/wght.css";
import { AssistantProvider } from "../components/assistant/assistant-provider";
import { FloatingChat } from "../components/assistant/floating-chat";
import { Header } from "../components/layout/header";
import { OfflineGuard } from "../components/layout/offline-guard";
import { SessionViewProvider } from "../components/layout/session-view-provider";
import { SnackbarProvider } from "../components/layout/snackbar-provider";
import { authEnabled, sessionView } from "../data/session";
import { SalValorThemeProvider } from "../theme/theme-provider";
import "./globals.css";

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafbfc" },
    { media: "(prefers-color-scheme: dark)", color: "#111827" },
  ],
};

export const metadata: Metadata = {
  title: "SalValor",
  description: "Controle, patrimônio e evolução.",
  appleWebApp: { capable: true, title: "SalValor", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/salvalor.svg", type: "image/svg+xml" }],
    apple: "/icons/salvalor-180.png",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { status, viewKey } = await sessionView();
  const configured = authEnabled();
  const showNavigation = status !== "unavailable";
  const content = <AssistantProvider><SnackbarProvider>
    <div className={showNavigation ? "salvalor-app salvalor-with-navigation" : "salvalor-app"}>
      <Suspense><Header
        signedIn={status === "active"}
        showNavigation={showNavigation}
        showHomeSignIn={status === "anonymous"}
      /></Suspense>
      {children}
      {showNavigation && <FloatingChat />}
    </div>
  </SnackbarProvider></AssistantProvider>;
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body>
        <InitColorSchemeScript attribute='[data-theme="%s"]' />
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <SalValorThemeProvider>
            <OfflineGuard>{configured ? (
              <SessionViewProvider key={viewKey} viewKey={viewKey} sync={status !== "unavailable"}>
                {content}
              </SessionViewProvider>
            ) : content}</OfflineGuard>
          </SalValorThemeProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
