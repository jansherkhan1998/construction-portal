import { Suspense } from "react";
import EmployeesContent from "./employees-content";

function EmployeesLoading() {
  return (
    <div className="rounded-xl border bg-white p-10 text-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
      <p className="mt-4 text-sm text-slate-500">
        Loading employee management...
      </p>
    </div>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<EmployeesLoading />}>
      <EmployeesContent />
    </Suspense>
  );
}
