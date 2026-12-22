import { Navbar } from "@/components/layout/Navbar";
import { SiteFooter } from "@/features/site/SiteFooter";

// Public pages (pricing, legal, contact): the landing top bar, no sign-in required.
// data-app keeps the app's form styles; the padding clears the fixed navbar
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-app className="relative min-h-dvh">
      <Navbar />
      <div className="pt-[72px]">
        {children}
        <SiteFooter />
      </div>
    </div>
  );
}
