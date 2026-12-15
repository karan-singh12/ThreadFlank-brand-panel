import type { Metadata } from "next";
import { BrandPageHeader } from "@/features/brand-panel/BrandPageHeader";
import { BrandPage } from "@/features/brand-panel/BrandPage";
import { ContentLibrary } from "@/features/brand-panel/ai-studio/ContentLibrary";

export const metadata: Metadata = { title: "Saved copy — Threadflank", robots: { index: false } };

export default function SavedCopyPage() {
  return (
    <BrandPage
      head={
        <BrandPageHeader eyebrow="AI Studio" title="Saved copy" />
      }
    >
      <ContentLibrary />
    </BrandPage>
  );
}
