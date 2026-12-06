import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Download,
  ChevronLeft,
  ChevronRight,
  Church,
  Clock,
  ExternalLink,
  Facebook,
  Heart,
  Instagram,
  Home,
  LayoutGrid,
  Mail,
  Mic,
  Menu,
  Music,
  Phone,
  Play,
  Radio,
  Search,
  Users,
  MapPin,
  X,
  type LucideProps,
} from "lucide-react";
import type { ComponentType } from "react";

// Two palms pressed together, fingers up.
function PrayingHands({ className, strokeWidth = 2, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M12 3.2C11.1 4.6 10.2 5.9 9.6 7.5C9.1 8.9 9 10.3 9.2 11.8L9 13.6C8.8 15.4 8.1 16.4 6.8 17.4L6.5 18.2L8.4 20.8H10.4C10.9 19.9 11.4 19 12 17.6C12.6 19 13.1 19.9 13.6 20.8H15.6L17.5 18.2L17.2 17.4C15.9 16.4 15.2 15.4 15 13.6L14.8 11.8C15 10.3 14.9 8.9 14.4 7.5C13.8 5.9 12.9 4.6 12 3.2Z" />
      <path d="M12 6.8V17.6M10.3 9.6L11.6 10.6M13.7 9.6L12.4 10.6M10.6 13.6L11.8 14.4M13.4 13.6L12.2 14.4" />
    </svg>
  );
}

const icons = {
  home: Home,
  book: BookOpen,
  pray: PrayingHands,
  church: Church,
  community: Users,
  live: Radio,
  more: LayoutGrid,
  search: Search,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "chevron-down": ChevronDown,
  phone: Phone,
  mail: Mail,
  pin: MapPin,
  clock: Clock,
  play: Play,
  music: Music,
  mic: Mic,
  heart: Heart,
  calendar: CalendarDays,
  "arrow-right": ArrowRight,
  download: Download,
  external: ExternalLink,
  facebook: Facebook,
  instagram: Instagram,
  menu: Menu,
  close: X,
} satisfies Record<string, ComponentType<LucideProps>>;

type IconName = keyof typeof icons;

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  const Cmp = icons[name];
  return <Cmp className={`ic ${className}`.trim()} strokeWidth={1.8} aria-hidden="true" focusable="false" />;
}

export type { IconName };
