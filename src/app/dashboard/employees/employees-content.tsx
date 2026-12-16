"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Role = "top_admin" | "planning_manager" | "site_engineer";
type Tab = "pending" | "approved" | "rejected";

type Employee = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  requested_role: Role | null;
  requested_site_name: string | null;
  status: string;
  created_at: string;
};

type Site = {
  id: string;
  name: string;
  location: string | null;
};

type Draft = {
  full_name: string;
  role: Role;
  site_id: string;
};

const roles: { value: Role; label: string }[] = [
  { value: "site_engineer", label: "Site Engineer" },
  { value: "planning_manager", label: "Planning Manager" },
  { value: "top_admin", label: "Top Admin" },
];

const roleLabel = (role: string) =>
  roles.find((item) => item.value === role)?.label ?? role;

export default function EmployeesContent() {
  const supabase = useMemo(() => createClient(), []);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [memberships, setMemberships] = useState<
    Record<string, string>
  >({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [tab, setTab] = useState<Tab>("pending");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadEmployees = useCallback(async () => {
    try {
      const [profileResult, siteResult, memberResult] =
        await Promise.all([
          supabase
            .from("profiles")
            .select(
              "id,email,full_name,role,requested_role,requested_site_name,status,created_at"
            )
            .order("created_at", { ascending: false }),

          supabase
            .from("construction_sites")
            .select("id,name,location")
            .order("name"),

          supabase
            .from("site_members")
            .select("user_id,site_id"),
        ]);

      if (profileResult.error) throw profileResult.error;
      if (siteResult.error) throw siteResult.error;
      if (memberResult.error) throw memberResult.error;

      const profileRows = (profileResult.data ?? []) as Employee[];
      const siteRows = (siteResult.data ?? []) as Site[];

      const memberMap: Record<string, string> = {};

      for (const member of memberResult.data ?? []) {
        memberMap[member.user_id] = member.site_id;
      }

      const nextDrafts: Record<string, Draft> = {};

      for (const employee of profileRows) {
        nextDrafts[employee.id] = {
          full_name: employee.full_name ?? "",
          role:
            employee.status === "pending"
              ? employee.requested_role ?? employee.role
              : employee.role,
          site_id: memberMap[employee.id] ?? "",
        };
      }

      setEmployees(profileRows);
      setSites(siteRows);
      setMemberships(memberMap);
      setDrafts(nextDrafts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load employee records."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  function refreshEmployees() {
    setLoading(true);
    setError("");
    void loadEmployees();
  }

  function updateDraft(id: string, changes: Partial<Draft>) {
    setDrafts((previous) => ({
      ...previous,
      [id]: {
        ...previous[id],
        ...changes,
      },
    }));
  }

  const filteredEmployees = employees.filter((employee) => {
    const matchesTab = employee.status === tab;

    const searchText = search.toLowerCase().trim();

    const matchesSearch =
      !searchText ||
      employee.full_name?.toLowerCase().includes(searchText) ||
      employee.email?.toLowerCase().includes(searchText);

    return matchesTab && matchesSearch;
  });

  const counts = {
    pending: employees.filter((e) => e.status === "pending").length,
    approved: employees.filter((e) => e.status === "approved").length,
    rejected: employees.filter((e) => e.status === "rejected").length,
  };

  async function approveEmployee(employee: Employee) {
    const draft = drafts[employee.id];

    if (!draft?.full_name.trim()) {
      setError("Please enter the employee's full name.");
      return;
    }

    if (draft.role === "site_engineer" && !draft.site_id) {
      setError("Select a construction site for this Site Engineer.");
      return;
    }

    setBusyId(employee.id);
    setError("");
    setMessage("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "admin_approve_employee",
        {
          p_user_id: employee.id,
          p_full_name: draft.full_name.trim(),
          p_role: draft.role,
          p_site_id:
            draft.role === "site_engineer"
              ? draft.site_id
              : null,
        }
      );

      if (rpcError) throw rpcError;

      setMessage(
        `${draft.full_name} has been approved successfully.`
      );

      await loadEmployees();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Employee approval failed."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function rejectEmployee(employee: Employee) {
    if (
      !window.confirm(
        `Are you sure you want to reject ${employee.full_name ?? employee.email}?`
      )
    ) {
      return;
    }

    setBusyId(employee.id);
    setError("");
    setMessage("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "admin_reject_employee",
        {
          p_user_id: employee.id,
        }
      );

      if (rpcError) throw rpcError;

      setMessage("Registration rejected successfully.");

      await loadEmployees();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Rejection failed."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function updateEmployee(employee: Employee) {
    const draft = drafts[employee.id];

    if (!draft?.full_name.trim()) {
      setError("Employee name cannot be empty.");
      return;
    }

    if (draft.role === "site_engineer" && !draft.site_id) {
      setError("Select a construction site for this Site Engineer.");
      return;
    }

    setBusyId(employee.id);
    setError("");
    setMessage("");

    try {
      const { error: rpcError } = await supabase.rpc(
        "admin_update_employee",
        {
          p_user_id: employee.id,
          p_full_name: draft.full_name.trim(),
          p_role: draft.role,
          p_site_id:
            draft.role === "site_engineer"
              ? draft.site_id
              : null,
        }
      );

      if (rpcError) throw rpcError;

      setMessage(
        `${draft.full_name} has been updated successfully.`
      );

      await loadEmployees();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Employee update failed."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Top Admin / Management
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Employee Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review registrations, manage roles and assign construction sites.
          </p>
        </div>

        <button
          onClick={refreshEmployees}
          disabled={loading}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-slate-500">Pending Applications</p>
          <p className="text-3xl font-bold text-amber-600 mt-2">
            {counts.pending}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-slate-500">Approved Employees</p>
          <p className="text-3xl font-bold text-emerald-600 mt-2">
            {counts.approved}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-slate-500">Rejected Applications</p>
          <p className="text-3xl font-bold text-red-600 mt-2">
            {counts.rejected}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b pb-3">
        {(
          [
            ["pending", "Pending Applications"],
            ["approved", "Approved Employees"],
            ["rejected", "Rejected"],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === value
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {label} ({counts[value]})
          </button>
        ))}
      </div>

      <div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by employee name or email..."
          className="w-full rounded-lg border border-slate-300 bg-white p-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border bg-white p-10 text-center text-slate-500">
          Loading employee records...
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="rounded-xl border bg-white p-10 text-center">
          <p className="font-semibold text-slate-700">
            No employees found
          </p>
          <p className="text-sm text-slate-500 mt-2">
            There are no matching records in this section.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEmployees.map((employee) => {
            const draft = drafts[employee.id];

            if (!draft) return null;

            const isPending = employee.status === "pending";
            const isBusy = busyId === employee.id;

            return (
              <article
                key={employee.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-bold text-lg text-slate-900 break-words">
                      {employee.full_name || "Name not provided"}
                    </h2>

                    <p className="text-sm text-slate-500 break-all">
                      {employee.email}
                    </p>

                    <p className="text-xs text-slate-400 mt-1">
                      Registered:{" "}
                      {new Date(employee.created_at).toLocaleString()}
                    </p>
                  </div>

                  <span
                    className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                      employee.status === "pending"
                        ? "bg-amber-100 text-amber-800"
                        : employee.status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {employee.status.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-sm font-medium text-slate-700 mb-1">
                      Employee full name
                    </span>
                    <input
                      value={draft.full_name}
                      onChange={(e) =>
                        updateDraft(employee.id, {
                          full_name: e.target.value,
                        })
                      }
                      disabled={!isPending && employee.status !== "approved"}
                      className="w-full rounded-lg border p-3 text-sm disabled:bg-slate-100"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-sm font-medium text-slate-700 mb-1">
                      Designation
                    </span>
                    <select
                      value={draft.role}
                      onChange={(e) =>
                        updateDraft(employee.id, {
                          role: e.target.value as Role,
                          site_id: "",
                        })
                      }
                      disabled={employee.status === "rejected"}
                      className="w-full rounded-lg border bg-white p-3 text-sm disabled:bg-slate-100"
                    >
                      {roles.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {draft.role === "site_engineer" && (
                    <label className="block">
                      <span className="block text-sm font-medium text-slate-700 mb-1">
                        Assigned construction site
                      </span>
                      <select
                        value={draft.site_id}
                        onChange={(e) =>
                          updateDraft(employee.id, {
                            site_id: e.target.value,
                          })
                        }
                        disabled={employee.status === "rejected"}
                        className="w-full rounded-lg border bg-white p-3 text-sm disabled:bg-slate-100"
                      >
                        <option value="">Select construction site</option>
                        {sites.map((site) => (
                          <option key={site.id} value={site.id}>
                            {site.name}
                            {site.location ? ` — ${site.location}` : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="text-sm text-slate-500">
                    <span className="block font-medium text-slate-700 mb-1">
                      Current designation
                    </span>
                    {roleLabel(employee.role)}
                  </div>

                  <div className="text-sm text-slate-500">
                    <span className="block font-medium text-slate-700 mb-1">
                      Requested site
                    </span>
                    {employee.requested_site_name || "Not provided"}
                  </div>

                  <div className="text-sm text-slate-500">
                    <span className="block font-medium text-slate-700 mb-1">
                      Current site assignment
                    </span>
                    {memberships[employee.id]
                      ? sites.find(
                          (site) =>
                            site.id === memberships[employee.id]
                        )?.name ?? "Assigned site"
                      : "No site assigned"}
                  </div>
                </div>

                {isPending && (
                  <div className="flex flex-wrap gap-3 border-t pt-4">
                    <button
                      onClick={() => void approveEmployee(employee)}
                      disabled={isBusy}
                      className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isBusy ? "Processing..." : "Approve Employee"}
                    </button>

                    <button
                      onClick={() => void rejectEmployee(employee)}
                      disabled={isBusy}
                      className="rounded-lg border border-red-300 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      Reject Registration
                    </button>
                  </div>
                )}

                {employee.status === "approved" && (
                  <div className="border-t pt-4">
                    <button
                      onClick={() => void updateEmployee(employee)}
                      disabled={isBusy}
                      className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {isBusy ? "Saving..." : "Save Employee Changes"}
                    </button>
                  </div>
                )}

                {employee.status === "rejected" && (
                  <p className="border-t pt-4 text-sm text-slate-500">
                    This registration has been rejected.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
