import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../api/authApi";
import { Button } from "../../../shared/components/Button";
import { toast } from "../../../shared/components/toast";
import { mapApiError } from "../../../shared/utils/mapApiError";

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.register(form);
      toast.success("Conta criada. Entre para continuar.");
      navigate("/login");
    } catch (err) {
      toast.error(mapApiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3">
      <h1 className="text-xl font-semibold">Criar conta</h1>
      <input aria-label="Usuário" className="rounded border p-2" value={form.username}
        onChange={(e) => setForm({ ...form, username: e.target.value })} />
      <input aria-label="E-mail" type="email" className="rounded border p-2" value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input aria-label="Senha" type="password" className="rounded border p-2" value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <Button type="submit" disabled={loading}>{loading ? "Criando…" : "Criar conta"}</Button>
      <Link to="/login">Já tenho conta</Link>
    </form>
  );
}
