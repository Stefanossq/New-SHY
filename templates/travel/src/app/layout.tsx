import "./globals.css";
import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import ConvexClientProvider from "./ConvexClientProvider";
import Header from "@/components/Header";
import { SITE } from "@/lib/site";
import { themeVars } from "@/lib/theme";
import { fontClass } from "@/lib/fonts";

export const metadata: Metadata = {
  title: SITE.name,
  description: SITE.description,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider appearance={{ baseTheme: dark }}>
      <html lang="pt-BR">
        <body className={fontClass} style={themeVars(SITE)}>
          <ConvexClientProvider>
            <Header />
            <main className="main-wrapper">
                {children}
            </main>
          </ConvexClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
