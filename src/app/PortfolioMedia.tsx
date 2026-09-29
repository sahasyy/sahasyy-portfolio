"use client";

import NextImage, { type ImageProps } from "next/image";
import { createContext, useContext } from "react";

export const MiniatureContext = createContext(false);

export default function PortfolioImage(props: ImageProps) {
  const miniature = useContext(MiniatureContext);
  // A scaled iframe otherwise requests desktop-resolution copies of every photo.
  return <NextImage {...props} sizes={miniature ? "96px" : props.sizes} />;
}
