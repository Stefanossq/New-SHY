import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import { dark } from "@clerk/themes";
import "./traco.css";
import ConvexClientProvider from "./ConvexClientProvider";
import { CartProvider } from "@/context/CartContext";
import { ToasterProvider } from "@/context/ToasterContext";
import Header from "@/components/Header";
import Toaster from "@/components/Toaster";
import { Footer } from "@/components/Traco";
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
    <ClerkProvider localization={ptBR} appearance={{ baseTheme: dark, variables: { colorPrimary: SITE.palette.accent } }}>
      <html lang="pt-BR">
        <body className={fontClass} style={themeVars(SITE)}>
          <ConvexClientProvider>
            <ToasterProvider>
              <CartProvider>
                <a href="#conteudo" className="skip">Ir para o conteúdo</a>
                <Header />
                <main id="conteudo">{children}</main>
                <Footer />
                <Toaster />
              </CartProvider>
            </ToasterProvider>
          </ConvexClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
