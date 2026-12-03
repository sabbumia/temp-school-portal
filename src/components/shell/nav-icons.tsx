import {
  GraduationCap,
  KeyRound,
  Contact,
  Presentation,
  LayoutDashboard,
  ScrollText,
  Settings,
  ShieldCheck,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { NavIcon } from "@/config/navigation";

/** Menu items cross the server/client boundary as plain names; icons are resolved here. */
const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  users: Users,
  shield: ShieldCheck,
  settings: Settings,
  scroll: ScrollText,
  user: User,
  key: KeyRound,
  students: GraduationCap,
  teachers: Presentation,
  profile: Contact,
};

export function NavIconView({ name, className }: { name: NavIcon; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} aria-hidden />;
}
