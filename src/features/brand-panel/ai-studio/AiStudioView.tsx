"use client";

import { ModelStudio } from "./ModelStudio";
import { ReelStudio } from "./ReelStudio";

/**
 * AI Studio: Video shoot (/ai-studio) and Model shoot (/model-shoot) are their own tabs in the top
 * bar, so each page is just its tool: the phone on the left, the workspace on the right.
 * The version before this redesign is kept, unused, in ./legacy.
 */
export function AiStudioView({ tool }: { tool: "video" | "shoot" }) {
  return tool === "video" ? <ReelStudio /> : <ModelStudio />;
}
