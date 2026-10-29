"use client";

import dynamic from "next/dynamic";

// Agentation (agentation.com): click any element, leave a note, and paste structured context into a coding agent.
// The import sits behind the development check so production builds don't even compile the toolbar.
const Agentation = process.env.NODE_ENV === "development"
  ? dynamic(() => import("agentation").then((module) => module.Agentation), { ssr: false })
  : () => null;

export default function DevFeedback() {
  return <Agentation />;
}
