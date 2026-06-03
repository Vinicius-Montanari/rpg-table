import { useState } from 'react';
import { login, register } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';

export function Login() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') await register({ name, username, email, password });
      const res = await login(email, password);
      setAuth(res.accessToken, res.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na autenticação');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full items-center justify-center bg-zinc-950 text-zinc-200">
      <div className="card w-[360px]">
        <h1 className="text-xl font-bold">VTT — Tabuleiro Virtual</h1>
        <p className="mb-4 text-sm text-zinc-400">
          {mode === 'login' ? 'Entrar na sua conta' : 'Criar uma conta'}
        </p>

        {mode === 'register' && (
          <>
            <label className="mb-1 mt-3 block text-xs text-zinc-400">Nome</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            <label className="mb-1 mt-3 block text-xs text-zinc-400">Username</label>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} />
          </>
        )}
        <label className="mb-1 mt-3 block text-xs text-zinc-400">E-mail</label>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="mb-1 mt-3 block text-xs text-zinc-400">Senha</label>
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />

        <div className="mt-2 min-h-[18px] text-sm text-red-400">{error}</div>

        <button className="btn mt-3 w-full" onClick={submit} disabled={loading}>
          {loading ? '...' : mode === 'login' ? 'Entrar' : 'Cadastrar e entrar'}
        </button>

        <div className="mt-4 text-center">
          <span
            className="cursor-pointer text-sm text-violet-300 hover:text-violet-200"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
          >
            {mode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
          </span>
        </div>
      </div>
    </div>
  );
}
