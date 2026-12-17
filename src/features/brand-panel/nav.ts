import { Award, BadgePercent, BarChart3, Handshake, BookmarkCheck, Layers, Megaphone, MessagesSquare, LayoutDashboard, Rocket, Store, UserRound, Video, Film, type LucideIcon } from "lucide-react";

export type BrandNavItem = { id: string; label: string; title: string; href: string; icon: LucideIcon };

/**
 * The tabs in the top bar and the phone tab bar. Keep this at five: any other section goes in
 * BRAND_MENU below, which the profile dropdown lists.
 */
export const BRAND_NAV: readonly BrandNavItem[] = [
  { id: "dashboard", label: "Dashboard", title: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { id: "catalog", label: "Catalog", title: "Catalog", href: "/catalog", icon: Layers },
  { id: "video-shoot", label: "Video shoot", title: "Video shoot", href: "/ai-studio", icon: Video },
  { id: "model-shoot", label: "Model shoot", title: "Model shoot", href: "/model-shoot", icon: UserRound },
  { id: "bidding", label: "Bidding", title: "Runway bidding", href: "/bidding", icon: Award },
];

/** Sections that don't get a tab. The profile dropdown lists these. */
export const BRAND_MENU: readonly BrandNavItem[] = [
  { id: "drops", label: "Launch drops", title: "Launch drops", href: "/drops", icon: Rocket },
  { id: "store", label: "Store page", title: "Store page", href: "/store", icon: Store },
  { id: "campaigns", label: "Campaigns", title: "Campaigns", href: "/campaigns", icon: Megaphone },
  { id: "promotions", label: "Promotions", title: "Promotions", href: "/promotions", icon: BadgePercent },
  { id: "creators", label: "Creators", title: "Creators", href: "/creators", icon: Handshake },
  { id: "community", label: "Community", title: "Community", href: "/community", icon: MessagesSquare },
  { id: "insights", label: "Insights", title: "Insights", href: "/insights", icon: BarChart3 },
  { id: "library", label: "Content library", title: "Content library", href: "/library", icon: BookmarkCheck },
  { id: "reels", label: "My reels", title: "My reels", href: "/reels", icon: Film },
];

export const isNavActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * Workspaces rather than documents: exactly one screen tall on phones too, with their panes
 * scrolling inside. Every other page scrolls normally on phones.
 */
const FILL_ROUTES = ["/ai-studio", "/model-shoot"];
export const isFillRoute = (pathname: string) => FILL_ROUTES.some((href) => isNavActive(pathname, href));
