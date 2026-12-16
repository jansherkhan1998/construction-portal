import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  Building2,
  Users,
  ClipboardCheck,
  Clock,
  MapPin,
  ArrowUpRight,
  CalendarDays,
  Image as ImageIcon,
  Bell,
} from "lucide-react";

type Site = {
  id: string;
  name: string;
  location: string | null;
  created_at: string;
};

type Report = {
  id: string;
  site_id: string;
  report_date: string;
  status: string;
  work_completed: string;
  created_at: string;
};

type Media = {
  id: string;
  site_id: string;
  media_type: string;
  secure_url: string;
  created_at: string;
};

type AssignedEngineer = {
  site_id: string;
  engineer_id: string;
  full_name: string | null;
};

type Employee = {
  id: string;
  full_name: string | null;
  email: string;
  requested_role: string | null;
  created_at: string;
};

type Notification = {
  id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
};

const roleLabels: Record<string, string> = {
  top_admin: "Top Administrator",
  planning_manager: "Planning Manager",
  site_engineer: "Site Engineer",
};

export default async function DashboardContent() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="p-8 text-red-600">
        Please sign in to view your dashboard.
      </div>
    );
  }

  // Read only the authenticated user's own profile.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.status !== "approved" ||
    !["top_admin", "planning_manager", "site_engineer"].includes(
      profile.role
    )
  ) {
    return (
      <div className="p-8 text-red-600">
        Your account is not approved for dashboard access.
      </div>
    );
  }

  const role = profile.role;
  const isTopAdmin = role === "top_admin";
  const isPlanningManager = role === "planning_manager";
  const isSiteEngineer = role === "site_engineer";

  const now = new Date();
  const firstDayOfMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  )
    .toISOString()
    .slice(0, 10);

  let assignedSiteIds: string[] | null = null;
  let assignedEngineers: AssignedEngineer[] = [];

  // Site Engineers must first retrieve their own site memberships.
  if (isSiteEngineer) {
    const { data: memberships, error } = await supabase
      .from("site_members")
      .select("site_id")
      .eq("user_id", user.id);

    if (error) {
      return (
        <div className="p-8 text-red-600">
          Could not load your assigned sites: {error.message}
        </div>
      );
    }

    assignedSiteIds = [
      ...new Set((memberships ?? []).map((membership) => membership.site_id)),
    ];
  }

  // Planning Managers use the restricted RPC, not direct employee profile access.
  if (isPlanningManager) {
    const { data, error } = await supabase.rpc(
      "get_site_assigned_engineers"
    );

    if (error) {
      return (
        <div className="p-8 text-red-600">
          Could not load assigned engineer information: {error.message}
        </div>
      );
    }

    assignedEngineers = (data ?? []) as AssignedEngineer[];
  }

  let sites: Site[] = [];
  let reports: Report[] = [];
  let media: Media[] = [];

  let siteCount = 0;
  let reportCount = 0;
  let mediaCount = 0;

  // Explicitly scope every Site Engineer query to assigned site IDs.
  if (isSiteEngineer && assignedSiteIds) {
    if (assignedSiteIds.length > 0) {
      const [sitesResult, reportsResult, mediaResult, reportCountResult] =
        await Promise.all([
          supabase
            .from("construction_sites")
            .select("id, name, location, created_at")
            .in("id", assignedSiteIds)
            .order("created_at", { ascending: false }),

          supabase
            .from("daily_progress_reports")
            .select(
              "id, site_id, report_date, status, work_completed, created_at"
            )
            .in("site_id", assignedSiteIds)
            .order("created_at", { ascending: false })
            .limit(5),

          supabase
            .from("dpr_media")
            .select("id, site_id, media_type, secure_url, created_at", {
              count: "exact",
            })
            .in("site_id", assignedSiteIds)
            .order("created_at", { ascending: false })
            .limit(6),

          supabase
            .from("daily_progress_reports")
            .select("id", { count: "exact", head: true })
            .in("site_id", assignedSiteIds)
            .gte("report_date", firstDayOfMonth),
        ]);

      const error =
        sitesResult.error ||
        reportsResult.error ||
        mediaResult.error ||
        reportCountResult.error;

      if (error) {
        return (
          <div className="p-8 text-red-600">
            Could not load assigned-site dashboard data: {error.message}
          </div>
        );
      }

      sites = (sitesResult.data ?? []) as Site[];
      reports = (reportsResult.data ?? []) as Report[];
      media = (mediaResult.data ?? []) as Media[];
      siteCount = sitesResult.count ?? sites.length;
      reportCount = reportCountResult.count ?? 0;
      mediaCount = mediaResult.count ?? 0;
    }
  } else {
    // Top Admin and Planning Manager can see all sites through RLS.
    const [
      sitesResult,
      reportsResult,
      mediaResult,
      siteCountResult,
      reportCountResult,
      mediaCountResult,
    ] = await Promise.all([
      supabase
        .from("construction_sites")
        .select("id, name, location, created_at")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(5),

      supabase
        .from("daily_progress_reports")
        .select(
          "id, site_id, report_date, status, work_completed, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(5),

      supabase
        .from("dpr_media")
        .select("id, site_id, media_type, secure_url, created_at")
        .order("created_at", { ascending: false })
        .limit(6),

      supabase
        .from("construction_sites")
        .select("id", { count: "exact", head: true })
        .eq("status", "approved"),

      supabase
        .from("daily_progress_reports")
        .select("id", { count: "exact", head: true })
        .gte("report_date", firstDayOfMonth),

      supabase
        .from("dpr_media")
        .select("id", { count: "exact", head: true }),
    ]);

    const error =
      sitesResult.error ||
      reportsResult.error ||
      mediaResult.error ||
      siteCountResult.error ||
      reportCountResult.error ||
      mediaCountResult.error;

    if (error) {
      return (
        <div className="p-8 text-red-600">
          Could not load dashboard data: {error.message}
        </div>
      );
    }

    sites = (sitesResult.data ?? []) as Site[];
    reports = (reportsResult.data ?? []) as Report[];
    media = (mediaResult.data ?? []) as Media[];

    siteCount = siteCountResult.count ?? 0;
    reportCount = reportCountResult.count ?? 0;
    mediaCount = mediaCountResult.count ?? 0;
  }

  // Notifications are always restricted to the authenticated user.
  const { data: notificationsData, error: notificationsError } =
    await supabase
      .from("notifications")
      .select("id, title, body, is_read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

  if (notificationsError) {
    return (
      <div className="p-8 text-red-600">
        Could not load notifications: {notificationsError.message}
      </div>
    );
  }

  const notifications = (notificationsData ?? []) as Notification[];

  // Employee approvals are available to Top Admin and Planning Manager.
  let approvedEmployeeCount = 0;
  let pendingEmployeeCount = 0;
  let pendingEmployees: Employee[] = [];

  if (isTopAdmin || isPlanningManager) {
    const [approvedResult, pendingResult, pendingListResult] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("status", "approved"),

        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),

        supabase
          .from("profiles")
          .select("id, full_name, email, requested_role, created_at")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

    const employeeError =
      approvedResult.error || pendingResult.error || pendingListResult.error;

    if (employeeError) {
      return (
        <div className="p-8 text-red-600">
          Could not load employee statistics: {employeeError.message}
        </div>
      );
    }

    approvedEmployeeCount = approvedResult.count ?? 0;
    pendingEmployeeCount = pendingResult.count ?? 0;
    pendingEmployees = (pendingListResult.data ?? []) as Employee[];
  }

  const siteNames = new Map(sites.map((site) => [site.id, site.name]));

  const engineersBySite = new Map<string, string[]>();

  for (const engineer of assignedEngineers) {
    const names = engineersBySite.get(engineer.site_id) ?? [];
    names.push(engineer.full_name || "Name not provided");
    engineersBySite.set(engineer.site_id, names);
  }

  const assignedSiteNames = sites.map((site) => site.name);
  const assignedSiteDisplay =
    assignedSiteNames.length > 0
      ? assignedSiteNames.join(", ")
      : "No site assigned";

  const stats = [
    {
      title: isSiteEngineer
        ? assignedSiteNames.length === 1
          ? "Assigned Site"
          : "Assigned Sites"
        : "Construction Sites",
      value: isSiteEngineer ? assignedSiteDisplay : siteCount,
      detail: isSiteEngineer
        ? assignedSiteNames.length === 1
          ? "Your assigned construction site"
          : "Your assigned construction sites"
        : "Sites registered in the portal",
      icon: Building2,
      color: "blue",
    },
    {
      title: "Reports This Month",
      value: reportCount,
      detail: "Based on report date",
      icon: ClipboardCheck,
      color: "purple",
    },
    {
      title: "Site Media",
      value: mediaCount,
      detail: "Recent accessible photos and videos",
      icon: ImageIcon,
      color: "green",
    },
    ...(isTopAdmin
      ? [
          {
            title: "Approved Employees",
            value: approvedEmployeeCount,
            detail: "Approved employee accounts",
            icon: Users,
            color: "green",
          },
          {
            title: "Pending Approvals",
            value: pendingEmployeeCount,
            detail: "Employee accounts awaiting review",
            icon: Clock,
            color: "orange",
          },
        ]
      : []),
  ];

  const colorStyles: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    purple: "bg-purple-50 text-purple-600",
    orange: "bg-orange-50 text-orange-600",
  };

  return (
    <div className="p-5 md:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome, {profile.full_name || "BuildTrack User"}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Here&apos;s an overview of your construction operations.
          </p>
        </div>

        <span className="text-xs font-medium bg-blue-50 text-blue-700 px-3 py-2 rounded-full w-fit">
          {roleLabels[role]}
        </span>
      </div>

      {/* Role-specific statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <p
                    className={
                      isSiteEngineer && stat.title.startsWith("Assigned")
                        ? "text-base font-semibold text-gray-900 mt-2 break-words"
                        : "text-3xl font-bold text-gray-900 mt-2"
                    }
                  >
                    {stat.value}
                  </p>
                </div>

                <div className={`p-3 rounded-xl ${colorStyles[stat.color]}`}>
                  <Icon size={22} />
                </div>
              </div>

              <p className="text-xs text-gray-400 mt-4">{stat.detail}</p>
            </div>
          );
        })}
      </div>

      {/* Role-specific quick actions */}
      <section className="bg-white border border-gray-200 rounded-xl p-5 mb-8">
        <h2 className="font-semibold text-gray-900 mb-4">Quick Actions</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {isSiteEngineer ? (
            <>
              <Link
                href="/dashboard/reports"
                className="flex items-center justify-between gap-2 border border-gray-200 rounded-lg p-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Reports <ArrowUpRight size={16} />
              </Link>
              <Link
                href="/dashboard/media"
                className="flex items-center justify-between gap-2 border border-gray-200 rounded-lg p-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Site Media <ArrowUpRight size={16} />
              </Link>
              <Link
                href="/dashboard/ai-assistant"
                className="flex items-center justify-between gap-2 border border-gray-200 rounded-lg p-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                AI Assistant <ArrowUpRight size={16} />
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/dashboard/sites"
                className="flex items-center justify-between gap-2 border border-gray-200 rounded-lg p-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Construction Sites <ArrowUpRight size={16} />
              </Link>
              <Link
                href="/dashboard/reports"
                className="flex items-center justify-between gap-2 border border-gray-200 rounded-lg p-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Daily Reports <ArrowUpRight size={16} />
              </Link>
              <Link
                href="/dashboard/notifications"
                className="flex items-center justify-between gap-2 border border-gray-200 rounded-lg p-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Notifications <ArrowUpRight size={16} />
              </Link>
              {isTopAdmin && (
                <Link
                  href="/dashboard/employees"
                  className="flex items-center justify-between gap-2 border border-gray-200 rounded-lg p-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Employee Management <ArrowUpRight size={16} />
                </Link>
              )}
            </>
          )}
        </div>
      </section>

      {/* Recent reports */}
      <section className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-8">
        <div className="p-5 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">
            Recent Daily Reports
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Latest reports visible to your account.
          </p>
        </div>

        {reports.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">
            No daily reports are available yet.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {reports.map((report) => (
              <div
                key={report.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-gray-900">
                    {siteNames.get(report.site_id) ?? "Construction Site"}
                  </p>
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                    {report.work_completed}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full">
                    {report.status}
                  </span>
                  <span className="text-xs text-gray-500">
                    {new Date(report.report_date).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="p-4 border-t border-gray-100">
          <Link
            href="/dashboard/reports"
            className="text-sm text-blue-600 hover:underline"
          >
            Open Daily Reports
          </Link>
        </div>
      </section>

      {/* Sites with assigned engineer names */}
      <section className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-8">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">
            {isSiteEngineer ? "My Assigned Sites" : "Construction Sites"}
          </h2>

          <Link
            href="/dashboard/sites"
            className="text-sm text-blue-600 hover:underline"
          >
            View sites
          </Link>
        </div>

        {sites.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">
            {isSiteEngineer
              ? "You have not been assigned to any construction sites yet."
              : "No construction sites have been added yet."}
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {sites.map((site) => (
              <div
                key={site.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="flex items-start gap-3">
                  <Building2 className="text-blue-600 mt-1" size={19} />
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {site.name}
                    </p>
                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                      <MapPin size={13} />
                      {site.location || "Location not specified"}
                    </p>

                    {isPlanningManager && (
                      <p className="text-xs text-slate-500 mt-2">
                        Assigned engineer:{" "}
                        {engineersBySite.get(site.id)?.join(", ") ||
                          "No approved engineer assigned"}
                      </p>
                    )}
                  </div>
                </div>

                <span className="text-xs text-gray-400">
                  Added {new Date(site.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent media */}
      <section className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-8">
        <div className="p-5 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">
            Recent Site Photos &amp; Videos
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Media from sites accessible to your account.
          </p>
        </div>

        {media.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">
            No site media is available yet.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {media.map((item) => (
              <div
                key={item.id}
                className="p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ImageIcon className="text-blue-600 shrink-0" size={20} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">
                      {siteNames.get(item.site_id) ?? "Construction Site"}
                    </p>
                    <p className="text-xs text-gray-500">
                      {item.media_type} ·{" "}
                      {new Date(item.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <a
                  href={item.secure_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-blue-600 hover:underline shrink-0"
                >
                  View media
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Employee applications for authorized management roles */}
      {(isTopAdmin || isPlanningManager) && (
        <section className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-8">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">
              Pending Employee Applications
            </h2>

            <Link
              href="/dashboard/employees"
              className="text-sm text-blue-600 hover:underline"
            >
              Review
            </Link>
          </div>

          {pendingEmployees.length === 0 ? (
            <p className="p-5 text-sm text-gray-500">
              There are no pending employee applications.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {pendingEmployees.map((employee) => (
                <div key={employee.id} className="p-4 flex items-start gap-3">
                  <Users className="text-orange-500 mt-1" size={18} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">
                      {employee.full_name || employee.email}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {employee.requested_role || "Role not specified"}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Applied{" "}
                      {new Date(employee.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Own notifications only */}
      <section className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-8">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Recent Notifications</h2>
          <Bell size={18} className="text-slate-500" />
        </div>

        {notifications.length === 0 ? (
          <p className="p-5 text-sm text-gray-500">
            You have no notifications.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {notifications.map((notification) => (
              <div key={notification.id} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-gray-900">
                    {notification.title}
                  </p>
                  {!notification.is_read && (
                    <span className="text-xs text-blue-600">New</span>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  {notification.body}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="p-4 border-t border-gray-100">
          <Link
            href="/dashboard/notifications"
            className="text-sm text-blue-600 hover:underline"
          >
            View notifications
          </Link>
        </div>
      </section>

      <div className="mt-8 pt-5 border-t border-gray-200 flex items-center gap-2 text-xs text-gray-400">
        <CalendarDays size={14} />
        BuildTrack · {roleLabels[role]}
      </div>
    </div>
  );
}