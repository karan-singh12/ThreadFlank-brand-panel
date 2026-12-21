"use client";

import { ModelStudio } from "./ModelStudio";
import { ReelStudio } from "./ReelStudio";

// Video shoot and Model shoot each have their own tab, so the page is just the tool
export function AiStudioView({ tool }: { tool: "video" | "shoot" }) {
  return tool === "video" ? <ReelStudio /> : <ModelStudio />;
}
