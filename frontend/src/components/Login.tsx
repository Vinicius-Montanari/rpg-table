import { useState, type FormEvent } from 'react';
import { DiceFive } from '@phosphor-icons/react';
import { login, register } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/errors';

export function Login() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isLogin = mode === 'login';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (!isLogin) await register({ name, username, email, password });
      const res = await login(email, password);
      setAuth(res.accessToken, res.user);
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível entrar. Confira o e-mail e a senha.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kn-main relative isolate flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-sidebar-border/50 bg-sidebar-accent/35 text-primary">
            <DiceFive size={22} weight="duotone" />
          </span>
          <span data-brand className="font-display text-base font-semibold">
            VTT
          </span>
        </div>

        <form onSubmit={submit} className="rounded-2xl border border-border/60 bg-card p-6 shadow-lg">
          <h1 className="font-display text-2xl font-semibold">{isLogin ? 'Entrar' : 'Criar conta'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{isLogin ? 'Acesse suas campanhas e fichas.' : 'Leva menos de um minuto.'}</p>

          <div className="mt-5 flex flex-col gap-4">
            {!isLogin && (
              <>
                <Field id="login-name" label="Nome">
                  <Input id="login-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
                </Field>
                <Field id="login-username" label="Nome de usuário" hint="Usado para sussurros no chat: /w nome mensagem">
                  <Input id="login-username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
                </Field>
              </>
            )}
            <Field id="login-email" label="E-mail">
              <Input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field id="login-password" label="Senha">
              <Input
                id="login-password"
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
          </div>

          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" className="mt-5 w-full" disabled={loading}>
            {loading ? 'Entrando…' : isLogin ? 'Entrar' : 'Criar conta e entrar'}
          </Button>

          <button
            type="button"
            className="mt-4 w-full text-center text-sm text-primary hover:underline"
            onClick={() => {
              setMode(isLogin ? 'register' : 'login');
              setError('');
            }}
          >
            {isLogin ? 'Não tem conta? Criar conta' : 'Já tem conta? Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
