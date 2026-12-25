import { Gochi_Hand, Patrick_Hand } from "next/font/google";

const hand = Gochi_Hand({ subsets: ["latin"], weight: "400", variable: "--hand", display: "swap" });
const body = Patrick_Hand({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--body", display: "swap" });

/** Aplicada no <body>: letra de título (--hand) e de texto (--body). */
export const fontClass = `${hand.variable} ${body.variable} ${body.className}`;
