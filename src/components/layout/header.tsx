
import { Bell, Search, UserCircle } from "lucide-react";

export default function Header() {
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

        <button aria-label="Notifications" className="relative text-slate-600">
          <Bell size={21} />
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500" />
        </button>

        <div className="flex items-center gap-2">
          <UserCircle size={30} className="text-slate-500" />
          <div className="hidden sm:block">
            <p className="text-sm font-semibold">Administrator</p>
            <p className="text-xs text-slate-500">Admin</p>
          </div>
        </div>
      </div>
    </header>
  );
}
