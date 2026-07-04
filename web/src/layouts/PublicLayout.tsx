import { Outlet } from "react-router-dom";

export function PublicLayout() {
  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto max-w-md p-4">
        <Outlet />
      </main>
    </div>
  );
}
