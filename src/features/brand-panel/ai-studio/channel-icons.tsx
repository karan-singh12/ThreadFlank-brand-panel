import { cn } from "@/lib/utils";

/**
 * The places a brand's copy can go, drawn as the things they actually are.
 *
 * Where the destination is a real product — Instagram, WhatsApp, Google — this is that product's own
 * mark in its own colours, on the rounded tile it wears on a phone's home screen. A brand picking
 * where its caption is going recognises the app before it reads the word underneath. The three
 * destinations that belong to the brand itself (its product page, its title field, its drop
 * announcement) get marks drawn in the same weight, so the row reads as one set rather than as four
 * logos and three leftovers.
 *
 * Each mark is a filled glyph on a 24-unit grid inside its tile, so all seven line up optically at
 * any size. No icon font, no network request, nothing to go faded.
 */

type MarkProps = { className?: string };

/** The tile every mark sits on: a rounded app square with a hairline and a soft drop. */
function Tile({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[13px] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.7)] ring-1 ring-inset ring-white/15",
        className
      )}
      style={style}
    >
      {children}
    </span>
  );
}

/** Instagram: the camera glyph in white on the app's own corner-to-corner gradient. */
export function InstagramMark({ className }: MarkProps) {
  return (
    <Tile className={className}>
      <svg viewBox="0 0 24 24" className="absolute inset-0 size-full">
        <defs>
          <radialGradient id="tf-ig" cx="28%" cy="104%" r="140%">
            <stop offset="0%" stopColor="#ffdd55" />
            <stop offset="18%" stopColor="#ffdd55" />
            <stop offset="38%" stopColor="#ff543e" />
            <stop offset="62%" stopColor="#c837ab" />
            <stop offset="100%" stopColor="#3f5bd9" />
          </radialGradient>
        </defs>
        <rect width="24" height="24" fill="url(#tf-ig)" />
      </svg>
      <svg viewBox="0 0 24 24" className="relative size-[60%]" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.4" y="2.4" width="19.2" height="19.2" rx="5.6" />
        <circle cx="12" cy="12" r="4.6" />
        <circle cx="17.6" cy="6.4" r="1.25" fill="#fff" stroke="none" />
      </svg>
    </Tile>
  );
}

/** WhatsApp: the handset-in-a-bubble, white on the app's green. */
function WhatsAppMark({ className }: MarkProps) {
  return (
    <Tile className={cn("bg-[#25d366]", className)}>
      <svg viewBox="0 0 24 24" className="size-[64%]" fill="#fff">
        <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.14-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.91-2.21-.25-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.7.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.08-.13-.27-.2-.57-.35M12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26A9.88 9.88 0 0 1 12.05 2a9.83 9.83 0 0 1 6.99 2.9 9.83 9.83 0 0 1 2.89 6.99 9.88 9.88 0 0 1-9.88 9.9m8.41-18.3A11.82 11.82 0 0 0 12.05.02C5.5.02.16 5.35.16 11.9c0 2.1.55 4.15 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45 11.9 11.9 0 0 0 11.89-11.9 11.82 11.82 0 0 0-3.48-8.4Z" />
      </svg>
    </Tile>
  );
}

/** Google: the four-colour G on white, the way it sits in a search bar. */
function GoogleMark({ className }: MarkProps) {
  return (
    <Tile className={cn("bg-snow", className)}>
      <svg viewBox="0 0 48 48" className="size-[62%]">
        <path fill="#4285f4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z" />
        <path fill="#34a853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z" />
        <path fill="#fbbc05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z" />
        <path fill="#ea4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z" />
      </svg>
    </Tile>
  );
}

/**
 * Email: a sealed envelope with its flap, not an app. This one is the brand's own newsletter,
 * so it wears no mail provider's badge — putting Gmail's mark here would claim a connection the
 * panel does not have.
 */
function EmailMark({ className }: MarkProps) {
  return (
    <Tile className={cn("bg-gradient-to-br from-[#4f8cff] to-[#1f5fd6]", className)}>
      <svg viewBox="0 0 24 24" className="size-[58%]">
        <rect x="1.5" y="4.5" width="21" height="15" rx="2.6" fill="#fff" />
        <path d="M2.6 6.4 12 13.2l9.4-6.8" fill="none" stroke="#1f5fd6" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M2.6 17.6 9 12.2M21.4 17.6 15 12.2" fill="none" stroke="#1f5fd6" strokeWidth="1.5" strokeLinecap="round" opacity=".45" />
      </svg>
    </Tile>
  );
}

/** The brand's own product page: a browser window with the piece and its copy in it. */
function ProductPageMark({ className }: MarkProps) {
  return (
    <Tile className={cn("bg-gradient-to-br from-[#2bd4e8] to-[#1f74ff]", className)}>
      <svg viewBox="0 0 24 24" className="size-[62%]">
        <rect x="2.5" y="3.5" width="19" height="17" rx="2.4" fill="#fff" />
        <path d="M2.5 7.4h19" stroke="#0e3f86" strokeWidth="1.1" opacity=".35" />
        <circle cx="5" cy="5.5" r=".72" fill="#0e3f86" opacity=".45" />
        <circle cx="7.2" cy="5.5" r=".72" fill="#0e3f86" opacity=".45" />
        <rect x="4.6" y="9.4" width="6.6" height="8.4" rx="1.1" fill="#1f74ff" opacity=".28" />
        <path d="M6.1 15.6 7.8 13l1.9 2.6" stroke="#1f74ff" strokeWidth="1.1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="12.9" y="9.6" width="6.5" height="1.5" rx=".75" fill="#0e3f86" opacity=".65" />
        <rect x="12.9" y="12.3" width="4.6" height="1.2" rx=".6" fill="#0e3f86" opacity=".32" />
        <rect x="12.9" y="14.6" width="5.6" height="1.2" rx=".6" fill="#0e3f86" opacity=".32" />
      </svg>
    </Tile>
  );
}

/** The title field: a price tag, which is what a short searchable name really is. */
function ProductTitleMark({ className }: MarkProps) {
  return (
    <Tile className={cn("bg-gradient-to-br from-[#9aa0b8] to-[#454457]", className)}>
      <svg viewBox="0 0 24 24" className="size-[58%]">
        <path d="M11.3 2.6H20a1.4 1.4 0 0 1 1.4 1.4v8.7a1.4 1.4 0 0 1-.41.99l-8.7 8.7a1.4 1.4 0 0 1-1.98 0l-8.7-8.7a1.4 1.4 0 0 1 0-1.98l8.7-8.7a1.4 1.4 0 0 1 .99-.41Z" fill="#fff" />
        <circle cx="16.9" cy="7.1" r="1.9" fill="#454457" />
        <path d="M7.4 12.2h6M7.4 15.1h4.1" stroke="#454457" strokeWidth="1.25" strokeLinecap="round" opacity=".6" />
      </svg>
    </Tile>
  );
}

/** A drop announcement: the thing going up, not someone shouting about it. */
function LaunchMark({ className }: MarkProps) {
  return (
    <Tile className={cn("bg-gradient-to-br from-[#3a4566] to-[#0b1024]", className)}>
      <svg viewBox="0 0 24 24" className="size-[60%]">
        <path d="M12 1.8c3.4 2.5 5.2 6 5.2 10.1l-1.7 3.4H8.5l-1.7-3.4C6.8 7.8 8.6 4.3 12 1.8Z" fill="#fff" />
        <circle cx="12" cy="9" r="2.3" fill="#0b1024" />
        <path d="M8.5 13.1 5.1 15.3l1.4 2.9 2.4-1.6ZM15.5 13.1l3.4 2.2-1.4 2.9-2.4-1.6Z" fill="#fff" opacity=".82" />
        <path d="M10.4 17.4c.6 1.7 1.1 2.9 1.6 3.6.5-.7 1-1.9 1.6-3.6Z" fill="#ffd27a" />
      </svg>
    </Tile>
  );
}

/** Every destination's mark, keyed the way the channel list keys them. */
export const CHANNEL_MARKS = {
  instagram_caption: InstagramMark,
  whatsapp_broadcast: WhatsAppMark,
  seo_meta: GoogleMark,
  email_blurb: EmailMark,
  product_description: ProductPageMark,
  product_title: ProductTitleMark,
  launch_announcement: LaunchMark,
} as const;

export type ChannelMarkId = keyof typeof CHANNEL_MARKS;

export function ChannelMark({ id, className }: { id: ChannelMarkId; className?: string }) {
  const Mark = CHANNEL_MARKS[id];
  return <Mark className={className} />;
}
