"use client";

/* Legacy: AI Studio before the Dec 2026 redesign. No page uses this file; kept for reference only. */

import Link from "next/link";
import { useState } from "react";
import { Clapperboard, ImageIcon, PenLine, UserRound, type LucideIcon } from "lucide-react";
import { useReadyPanel } from "../../BrandPanelProvider";
import { ContentStudio } from "../ContentStudio";
import { ModelStudio } from "./ModelStudio";
import { PhotoTools } from "../PhotoTools";
import { ReelStudio } from "./ReelStudio";
import { Workspace } from "../studio-ui";

type ToolId = "reels" | "models" | "photo" | "write";

/** What a brand makes here. Everything made also lands in the Content library (profile menu). */
const TOOLS: { id: ToolId; label: string; icon: LucideIcon }[] = [
  { id: "reels", label: "Reels", icon: Clapperboard },
  { id: "models", label: "Model studio", icon: UserRound },
  { id: "photo", label: "Photo tools", icon: ImageIcon },
  { id: "write", label: "Write", icon: PenLine },
];

/**
 * AI Studio: one screen, no page title. The tab row and credits sit on top; the tool fills the rest.
 * Reels and Model studio are editors whose panes scroll inside them. Photo tools and Write are long
 * forms, so they scroll inside one area instead.
 */
export function AiStudioView() {
  const { brand } = useReadyPanel();
  const [tool, setTool] = useState<ToolId>("reels");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 items-center gap-2">
        <div role="tablist" aria-label="Studio" className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-full border border-edge bg-panel p-1 seg-track sm:flex-none">
          {TOOLS.map((t) => {
            const on = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTool(t.id)}
                className={`flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors sm:px-4 ${on ? "seg-on" : "text-fg-2 hover:text-fg"}`}
              >
                <t.icon className="size-4" aria-hidden />
                {t.label}
              </button>
            );
          })}
        </div>
        <Link href="/billing" className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-edge bg-panel px-3.5 text-sm text-fg-2 tabular-nums transition-colors hover:border-fg-3 sm:px-4">
          <span className="font-semibold text-fg">{brand.aiCredits}</span>
          <span className="hidden sm:inline">credits</span>
          <span className="hidden font-medium text-fg sm:inline">Top up</span>
        </Link>
      </div>

      {tool === "reels" ? (
        <ReelStudio />
      ) : tool === "models" ? (
        <ModelStudio />
      ) : (
        <div className="scroll-area min-h-0 flex-1 overflow-y-auto">
          <Workspace className="p-4 sm:p-6">{tool === "photo" ? <PhotoTools /> : <ContentStudio />}</Workspace>
        </div>
      )}
    </div>
  );
}
