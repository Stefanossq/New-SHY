import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import { dark } from "@clerk/themes";
import "./globals.css";
import ConvexClientProvider from "./ConvexClientProvider";
import AppProviders from "@/components/AppProviders";
import Assistant from "@/components/Assistant";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { fontClass } from "@/lib/fonts";
import { SITE } from "@/lib/site";
import { themeVars } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s — ${SITE.name}` },
  description: SITE.description,
};

export const viewport: Viewport = { themeColor: SITE.palette.background };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider
      localization={ptBR}
      appearance={{ baseTheme: SITE.style.light ? undefined : dark, variables: { colorPrimary: SITE.palette.accent } }}
    >
      <html lang="pt-BR">
        <body className={fontClass} style={themeVars(SITE)}>
          <ConvexClientProvider>
            <AppProviders>
              <a href="#conteudo" className="skip">Ir para o conteúdo</a>
              <Header />
              <main id="conteudo">{children}</main>
              <Footer />
              <Assistant />
            </AppProviders>
          </ConvexClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
