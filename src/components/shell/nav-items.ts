import {
  LayoutDashboard,
  Images,
  Film,
  Heart,
  FolderOpen,
  Trash2,
  HardDrive,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  mobile?: boolean;
}

export const primaryNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, mobile: true },
  { label: "Photos", href: "/photos", icon: Images, mobile: true },
  { label: "Videos", href: "/videos", icon: Film, mobile: true },
  { label: "Favorites", href: "/favorites", icon: Heart },
  { label: "Albums", href: "/albums", icon: FolderOpen, mobile: true },
];

export const secondaryNav: NavItem[] = [
  { label: "Trash", href: "/trash", icon: Trash2 },
  { label: "Storage", href: "/storage", icon: HardDrive, mobile: true },
];

export const utilityNav: NavItem[] = [
  { label: "Settings", href: "/settings", icon: Settings },
];
