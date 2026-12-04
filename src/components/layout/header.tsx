import Link from "next/link";
import { Bell, Search, UserCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const roleLabels: Record<string, string> = {
  top_admin: "Top Administrator",
  planning_manager: "Planning Manager",
  site_engineer: "Site Engineer",
};

export default async function Header() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let displayName = "BuildTrack User";
  let displayRole = "Member";
  let hasUnreadNotifications = false;

  if (user) {
    const { count: unreadCount, error: notificationsError } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false);

    hasUnreadNotifications = !notificationsError && (unreadCount ?? 0) > 0;
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role, status")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.status === "approved") {
      displayName = profile.full_name || user.email || displayName;
      displayRole = roleLabels[profile.role] || "Member";
    }
  }

  return (
    <header className="bg-white border-b border-slate-200 px-5 md:px-8 py-4 flex items-center justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Overview</h2>
        <p className="text-xs text-slate-500 mt-1">
          Construction management dashboard
        </p>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden md:flex items-center gap-2 bg-slate-100 rounded-lg px-3 py-2">
          <Search size={17} className="text-slate-400" />
          <input
            placeholder="Search..."
            className="bg-transparent outline-none text-sm w-36"
          />
        </div>

        <Link
          href="/dashboard/notifications"
          aria-label="Notifications"
          className="relative text-slate-600"
        >
          <Bell size={21} />
          {hasUnreadNotifications && (
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500" />
          )}
        </Link>

        <div className="flex items-center gap-2 min-w-0">
          <UserCircle size={30} className="text-slate-500 shrink-0" />
          <div className="hidden sm:block min-w-0">
            <p className="text-sm font-semibold text-slate-800 truncate">
              {displayName}
            </p>
            <p className="text-xs text-slate-500">{displayRole}</p>
          </div>
        </div>
      </div>
    </header>
  );
}