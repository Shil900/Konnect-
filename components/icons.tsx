// Small, dependency-free outline icon set (Twitter/Instagram-nav style)
// so the sidebar doesn't rely on emoji rendering differently across
// operating systems. All icons inherit color via `currentColor`.

type IconProps = { size?: number; className?: string };

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function HomeIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5 10v10h5v-6h4v6h5V10" />
    </svg>
  );
}

export function ExploreIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.35-4.35" />
    </svg>
  );
}

export function NewsIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <rect x="3" y="5" width="15" height="14" rx="1.5" />
      <path d="M7 9h7M7 12.5h7M7 16h4" />
      <path d="M18 8h1.5a1 1 0 0 1 1 1v9a1.5 1.5 0 0 1-1.5 1.5H18" />
    </svg>
  );
}

// Kept for now (unused since Nav switched to GroupsIcon below) rather
// than deleted -- see GroupsIcon for the current Groups nav icon.
export function CommunitiesIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 21V7l8-4 8 4v14" />
      <path d="M9 21v-6h6v6" />
      <path d="M9 9h.01M15 9h.01M9 13h.01M15 13h.01" />
    </svg>
  );
}

// Groups -- three overlapping people, reads clearly as "a group of
// people" rather than CommunitiesIcon's building/plot glyph above.
export function GroupsIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="9" cy="8" r="2.6" />
      <path d="M4 19c0-2.8 2.2-5 5-5s5 2.2 5 5" />
      <circle cx="17" cy="8.5" r="2.1" />
      <path d="M14.5 14.3c1.9.4 3.5 2.1 3.5 4.7" />
    </svg>
  );
}

export function DirectoryIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="9" cy="8" r="3" />
      <path d="M2.5 20c0-3.3 3-6 6.5-6s6.5 2.7 6.5 6" />
      <circle cx="17.5" cy="9" r="2.3" />
      <path d="M16 13.3c2.6.4 4.5 2.4 4.5 5.7" />
    </svg>
  );
}

export function SavedIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

export function BellIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}

// A camera glyph -- reads more clearly as "attach media" than a plain
// picture-frame icon, and matches what most apps use for this action.
export function MediaIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 8a2 2 0 0 1 2-2h1.5l1-2h7l1 2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" />
      <circle cx="12" cy="12.5" r="3.4" />
    </svg>
  );
}

export function MessageIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v10a1.5 1.5 0 0 1-1.5 1.5H8l-5 4V5.5Z" />
    </svg>
  );
}

export function ProfileIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 3.5-7 8-7s8 3 8 7" />
    </svg>
  );
}

// A proper cog/gear shape -- a circular body with 8 short teeth
// (thick, round-capped stroke segments) around the rim, plus a center
// hole, rather than the old asterisk-like spokes-from-center version
// that read more like a sun/loading icon than a gear.
export function GearIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base} strokeWidth={2.2}>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.2" />
      <path
        d="M19,12 L21.5,12
           M16.9,16.9 L18.7,18.7
           M12,19 L12,21.5
           M7.1,16.9 L5.3,18.7
           M5,12 L2.5,12
           M7.1,7.1 L5.3,5.3
           M12,5 L12,2.5
           M16.9,7.1 L18.7,5.3"
      />
    </svg>
  );
}

export function VideoIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <rect x="2.5" y="6" width="13" height="12" rx="2" />
      <path d="m21.5 8.5-6 3.5 6 3.5v-7Z" />
    </svg>
  );
}

// A document with a folded corner -- used for PDF attachments and circulars.
export function DocumentIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M6 3h8l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v5h5" />
      <path d="M8 13h8M8 16.5h8M8 9.5h3" />
    </svg>
  );
}

// Events calendar.
export function CalendarIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    </svg>
  );
}

// Birthdays & work anniversaries.
export function CakeIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 20v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6" />
      <path d="M2 20h20" />
      <path d="M4 15c1.2 0 1.2-1.2 2.4-1.2S7.6 15 8.8 15s1.2-1.2 2.4-1.2S12.4 15 13.6 15s1.2-1.2 2.4-1.2S18.2 15 19.4 15" />
      <path d="M8 12V8M12 12V6M16 12V8" />
      <path d="M12 3.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z" />
    </svg>
  );
}

// Innovation ideas portal.
export function LightbulbIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.45 1 1.15 1 1.9V16h5v-.2c0-.75.4-1.45 1-1.9A6 6 0 0 0 12 3Z" />
    </svg>
  );
}

// Training & e-learning.
export function GraduationCapIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M2 9.5 12 5l10 4.5-10 4.5-10-4.5Z" />
      <path d="M6 11.5V16c0 1.1 2.7 2.5 6 2.5s6-1.4 6-2.5v-4.5" />
      <path d="M21 9.5v5.5" />
    </svg>
  );
}

// Document sharing library.
export function FolderIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M3.5 6.5a1 1 0 0 1 1-1H9l2 2.5h8.5a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1h-16a1 1 0 0 1-1-1V6.5Z" />
    </svg>
  );
}

// Horizontal ellipsis -- "more options" affordance on a post card.
export function MoreIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
      <circle cx="5" cy="12" r="1.9" />
      <circle cx="12" cy="12" r="1.9" />
      <circle cx="19" cy="12" r="1.9" />
    </svg>
  );
}

// A trash can -- used next to the delete-post action.
export function TrashIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 7h16M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7M6.5 7 7.3 19a1 1 0 0 0 1 1h7.4a1 1 0 0 0 1-1L18.5 7" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

// Truck cab + cargo box -- fleet management's nav icon.
export function TruckIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M2 7h11v10H2z" />
      <path d="M13 10h4l4 3.2V17h-8z" />
      <circle cx="6.5" cy="18.5" r="1.8" />
      <circle cx="16.5" cy="18.5" r="1.8" />
    </svg>
  );
}

// A fuel pump nozzle -- used for the fuel management pages.
export function FuelIcon({ size = 22, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 21V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v16" />
      <path d="M3 21h10" />
      <path d="M12 10h2.5l3 2.5V18a1.3 1.3 0 0 1-2.6 0v-3.2a1 1 0 0 0-1-1H14" />
      <path d="M6 8h4" />
    </svg>
  );
}
