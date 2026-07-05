import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setLoading(true);
    try {
      await login({ username, password });
      navigate("/events");
    } catch (err) {
      toast.error(mapApiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3">
      <h1 className="text-xl font-semibold">Entrar</h1>
      <input aria-label="Usuário" className="rounded border p-2" value={username}
        onChange={(e) => setUsername(e.target.value)} />
      <input aria-label="Senha" type="password" className="rounded border p-2" value={password}
        onChange={(e) => setPassword(e.target.value)} />
      <Button type="submit" disabled={loading}>{loading ? "Entrando…" : "Entrar"}</Button>
      <Link to="/register">Criar conta</Link>
    </form>
  );
}
