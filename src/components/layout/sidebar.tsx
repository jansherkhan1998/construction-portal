import LogoutButton from "./logout-button";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LayoutDashboard, Building2, Users, ClipboardList, Bell, Image as ImageIcon, Bot, Settings, HardHat, ShieldCheck } from "lucide-react";

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Construction Sites", href: "/dashboard/sites", icon: Building2 },
  { label: "Employee Management", href: "/dashboard/employees", icon: Users },
  { label: "Daily Reports", href: "/dashboard/reports", icon: ClipboardList },
  { label: "Site Media", href: "/dashboard/media", icon: ImageIcon },
  { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
  { label: "AI Assistant", href: "/dashboard/ai-assistant", icon: Bot },
];

export default async function Sidebar() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let role: string | null = null;
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("role,status").eq("id",user.id).maybeSingle();
    if (profile?.status === "approved") role = profile.role;
  }
  const isAdmin = role === "top_admin";
  const isManager = role === "planning_manager";
  const isEngineer = role === "site_engineer";
  const visible = navigation.filter((item) => {
    if (item.href === "/dashboard/employees") return isAdmin || isManager;
    return true;
  }).map((item) => {
    if (isEngineer && item.href === "/dashboard/sites") return { ...item, label: "Your Assigned Sites" };
    if (isEngineer && item.href === "/dashboard/reports") return { ...item, label: "Reports" };
    if (isManager && item.href === "/dashboard/employees") return { ...item, label: "Employee Approvals" };
    return item;
  });

  return <aside className="sidebar flex min-h-screen flex-col p-4">
    <div className="mb-8 flex items-center gap-3 px-2 py-4"><div className="rounded-xl bg-blue-600 p-2.5 shadow-lg shadow-blue-950/30"><HardHat size={25} color="white"/></div><div className="brand-label"><h1 className="text-lg font-bold text-white">BuildTrack</h1><p className="text-xs text-slate-400">Construction Portal</p></div></div>
    <p className="nav-label mb-3 px-3 text-xs uppercase tracking-[0.18em] text-slate-500">Workspace</p>
    <nav className="flex flex-col gap-1.5">{visible.map(({label,href,icon:Icon})=><Link key={href} href={href} className="nav-item"><Icon size={19}/><span className="nav-label">{label}</span></Link>)}</nav>
    <div className="mt-auto"><div className="my-4 border-t border-slate-700"/><Link href="/dashboard/settings" className="nav-item"><Settings size={19}/><span className="nav-label">Settings</span></Link><div className="mt-5 rounded-xl border border-slate-700 bg-slate-800/80 p-3"><ShieldCheck size={22} className="mb-2 text-emerald-400"/><p className="brand-label text-sm font-semibold text-white">{isAdmin ? "Administrator Access" : isManager ? "Planning Workspace" : "Site Workspace"}</p><p className="brand-label mt-1 text-xs text-slate-400">Secure employee portal</p></div></div>
    <LogoutButton/>
  </aside>;
}
