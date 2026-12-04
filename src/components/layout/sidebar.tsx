
import LogoutButton from "./logout-button";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  LayoutDashboard,
  Building2,
  Users,
  ClipboardList,
  Bell,
  Image as ImageIcon,
  Bot,
  Settings,
  HardHat,
  ShieldCheck,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Construction Sites", href: "/dashboard/sites", icon: Building2 },
  { label: "Employee Management", href: "/dashboard/employees", icon: Users },
  { label: "Daily Reports", href: "/dashboard/reports", icon: ClipboardList },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  { label: "AI Assistant", href: "/dashboard/ai-assistant", icon: Bot },
];

export default async function Sidebar() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let role: string | null = null;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.status === "approved") {
      role = profile.role;
    }
  }

  const isTopAdmin = role === "top_admin";
  const isSiteEngineer = role === "site_engineer";

  const roleNavigation = navigation
    .filter((item) => item.href !== "/dashboard/employees" || isTopAdmin)
    .filter((item) => !(isSiteEngineer && item.href === "/dashboard/notifications"))
    .map((item) => {
      if (!isSiteEngineer) return item;

      if (item.href === "/dashboard/sites") {
        return { ...item, label: "Your Assigned Site" };
      }

      if (item.href === "/dashboard/reports") {
        return { ...item, label: "Reports" };
      }

      return item;
    });

  const visibleNavigation = isSiteEngineer
    ? [
        ...roleNavigation,
        { label: "Site Media", href: "/dashboard/media", icon: ImageIcon },
      ]
    : roleNavigation;

  return (
    <aside className="sidebar flex flex-col p-4">
      <div className="flex items-center gap-3 px-2 py-4 mb-8">
        <div className="bg-blue-600 rounded-xl p-2">
          <HardHat size={25} color="white" />
        </div>
        <div className="brand-label">
          <h1 className="font-bold text-white text-lg">BuildTrack</h1>
          <p className="text-xs text-slate-400">Construction Portal</p>
        </div>
      </div>

      <p className="nav-label text-xs uppercase tracking-widest text-slate-500 px-3 mb-3">
        Main Menu
      </p>

      <nav className="flex flex-col gap-2">
        {visibleNavigation.map(({ label, href, icon: Icon }) => (
          <Link key={href} href={href} className="nav-item">
            <Icon size={19} />
            <span className="nav-label">{label}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-auto">
        <div className="border-t border-slate-700 my-4" />
        <Link href="/dashboard/settings" className="nav-item">
          <Settings size={19} />
          <span className="nav-label">Settings</span>
        </Link>

        <div className="mt-5 rounded-xl bg-slate-800 p-3">
          <ShieldCheck size={22} className="text-green-400 mb-2" />
          <p className="brand-label text-sm font-semibold text-white">
            Secure Workspace
          </p>
          <p className="brand-label text-xs text-slate-400 mt-1">
            Project management portal
          </p>
        </div>
      </div>

      <LogoutButton />
    </aside>
  );
}
