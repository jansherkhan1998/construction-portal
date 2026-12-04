import { Suspense } from "react";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import DashboardContent from "./dashboard-content";

function DashboardLoading() {
  return (
    <div className="flex min-h-screen">
      <aside className="w-64 bg-slate-900 hidden md:block" />
      <main className="flex-1 p-8">
        <p className="text-sm text-gray-500">
          Loading your BuildTrack dashboard...
        </p>
      </main>
    </div>
  );
}

async function DashboardShell() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <main className="flex-1 min-w-0">
        <Header />
        <DashboardContent />
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardShell />
    </Suspense>
  );
}