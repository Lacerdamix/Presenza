import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../modules/auth/hooks/useAuth";
import { Button } from "../shared/components/Button";

export function HostLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between border-b bg-white px-4 py-3">
        <Link to="/events" className="font-semibold">Presenza</Link>
        <Button onClick={() => { logout(); navigate("/login"); }}>Sair</Button>
      </header>
      <main className="mx-auto max-w-4xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
