import type { Metadata } from "next";
import localFont from "next/font/local";
import {
  Anybody,
  Barlow_Condensed,
  Bungee_Outline,
  Hurricane,
  Pixelify_Sans,
  Unbounded,
} from "next/font/google";
import WelcomeIntro from "./WelcomeIntro";

const ndot77 = localFont({
  src: "../../../public/fonts/Ndot-77-JP-Extended-Latin.ttf",
  display: "block",
  preload: true,
  fallback: ["monospace"],
});

const neco = localFont({
  src: "../../../public/fonts/Neco-Variable.ttf",
  display: "block",
  preload: true,
  weight: "100 900",
  fallback: ["Georgia", "serif"],
});

const architekt = localFont({
  src: "../../../public/fonts/781bc78d102a85d51a4e41734c2fe072.ttf",
  display: "block",
  preload: true,
  weight: "400",
  fallback: ["monospace"],
});

const pixelify = Pixelify_Sans({
  subsets: ["latin"],
  weight: "variable",
  display: "block",
  preload: true,
});

const shoulders = Barlow_Condensed({
  subsets: ["latin"],
  weight: "700",
  display: "block",
  preload: true,
});

const outline = Bungee_Outline({
  subsets: ["latin"],
  weight: "400",
  display: "block",
  preload: true,
});

const anybody = Anybody({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal", "italic"],
  axes: ["wdth"],
  display: "block",
  preload: true,
});

const unbounded = Unbounded({
  subsets: ["latin"],
  weight: "variable",
  display: "block",
  preload: true,
});

const hurricane = Hurricane({
  subsets: ["latin"],
  weight: "400",
  display: "block",
  preload: true,
});

export const metadata: Metadata = {
  title: "Welcome Study | Sahas Sharma",
  description: "A randomized typographic opening study for Sahas Sharma's portfolio.",
};

export default function WindowPage() {
  return (
    <WelcomeIntro
      interfaceFontClass={architekt.className}
      nameFontClass={ndot77.className}
      fontClasses={[
        pixelify.className,
        neco.className,
        shoulders.className,
        outline.className,
        anybody.className,
        unbounded.className,
        hurricane.className,
      ]}
    />
  );
}
