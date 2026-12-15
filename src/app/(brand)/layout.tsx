import type { Viewport } from "next";
import { RequireAuth } from "@/features/auth/guards";
import { BrandPanelProvider } from "@/features/brand-panel/BrandPanelProvider";
import { BrandShell } from "@/features/brand-panel/BrandShell";
import { ThemeScope } from "@/features/theme/useTheme";

export const viewport: Viewport = {
  themeColor: "#010214",
  viewportFit: "cover",
};

/** Every signed-in brand tab (dashboard, catalog, AI studio, drops, bidding) shares this data and frame. */
export default function BrandLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Outside the auth guard so it's in the server HTML and sets the light / dark theme before paint. */}
      <ThemeScope />
      <RequireAuth signedOutTo="/">
        <BrandPanelProvider>
          <BrandShell>{children}</BrandShell>
        </BrandPanelProvider>
      </RequireAuth>
    </>
  );
}
