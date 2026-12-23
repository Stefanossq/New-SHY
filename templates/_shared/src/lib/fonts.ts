// Substituído pelo Gato Pingado ao gerar o projeto (fontes escolhidas para a marca).
import { Inter } from "next/font/google";

const font = Inter({ subsets: ["latin"], variable: "--font-heading", display: "swap" });

/** Aplicada no <body>: fonte do texto + variável --font-heading para os títulos. */
export const fontClass = `${font.variable} ${font.className}`;
