export const instant = false;

import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import {
  Building2,
  Users,
  ClipboardCheck,
  Clock,
  TrendingUp,
  MapPin,
  ArrowUpRight,
} from "lucide-react";

const stats = [
  {
    title: "Total Projects",
    value: "12",
    detail: "Across all locations",
    icon: Building2,
    color: "blue",
  },
  {
    title: "Active Employees",
    value: "48",
    detail: "Assigned workforce",
    icon: Users,
    color: "green",
  },
  {
    title: "Reports Submitted",
    value: "86",
    detail: "This month",
    icon: ClipboardCheck,
    color: "purple",
  },
  {
    title: "Pending Approvals",
    value: "5",
    detail: "Requires attention",
    icon: Clock,
    color: "orange",
  },
];

const projects = [
  { name: "Highway Development Phase I", location: "Peshawar", progress: 75, status: "On Track" },
  { name: "Commercial Plaza Construction", location: "Islamabad", progress: 48, status: "In Progress" },
  { name: "Residential Housing Project", location: "Lahore", progress: 32, status: "In Progress" },
  { name: "Bridge Infrastructure Project", location: "Mardan", progress: 90, status: "Near Completion" },
];

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 min-w-0">
        <Header />

        <div className="p-5 md:p-8 max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Welcome to Construction Portal
              </h1>
              <p className="text-sm text-slate-500 mt-2">
                Monitor projects, employees and daily construction activities.
              </p>
            </div>
            <span className="text-sm bg-blue-50 text-blue-700 px-4 py-2 rounded-lg">
              Administrator Workspace
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div className="stat-card" key={stat.title}>
                  <div className="flex justify-between items-center mb-5">
                    <span className="text-sm text-slate-500">{stat.title}</span>
                    <div className="bg-blue-50 text-blue-700 p-2 rounded-lg">
                      <Icon size={21} />
                    </div>
                  </div>
                  <p className="text-3xl font-bold text-slate-900">{stat.value}</p>
                  <p className="text-xs text-slate-500 mt-2">{stat.detail}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8">
            <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="font-bold text-slate-800">Project Progress</h2>
                  <p className="text-xs text-slate-500 mt-1">Current project overview</p>
                </div>
                <TrendingUp className="text-blue-600" size={22} />
              </div>

              <div className="space-y-6">
                {projects.map((project) => (
                  <div key={project.name}>
                    <div className="flex justify-between gap-3 mb-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{project.name}</p>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                          <MapPin size={12} /> {project.location}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-blue-700">{project.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-2">{project.status}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-bold text-slate-800 mb-5">Quick Actions</h2>
              <div className="space-y-3">
                {[
                  ["Manage Sites", "/dashboard/sites"],
                  ["Review Employees", "/dashboard/employees"],
                  ["View Daily Reports", "/dashboard/reports"],
                  ["Open AI Assistant", "/dashboard/ai-assistant"],
                ].map(([label, href]) => (
                  <a key={href} href={href} className="flex justify-between items-center border border-slate-200 rounded-lg p-3 text-sm hover:bg-slate-50">
                    {label}
                    <ArrowUpRight size={17} className="text-blue-600" />
                  </a>
                ))}
              </div>
            </section>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h2 className="font-bold text-slate-800">Active Construction Sites</h2>
                <p className="text-xs text-slate-500 mt-1">Project monitoring overview</p>
              </div>
              <Building2 size={22} className="text-blue-600" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="py-3">Project Name</th>
                    <th className="py-3">Location</th>
                    <th className="py-3">Progress</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.name} className="border-b last:border-0">
                      <td className="py-4 font-medium">{project.name}</td>
                      <td className="py-4 text-slate-500">{project.location}</td>
                      <td className="py-4">{project.progress}%</td>
                      <td className="py-4">
                        <span className="bg-green-50 text-green-700 px-3 py-1 rounded-full text-xs">
                          {project.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="text-center text-xs text-slate-400 mt-8">
            Construction Portal · Management Dashboard
          </p>
        </div>
      </main>
    </div>
  );
}
