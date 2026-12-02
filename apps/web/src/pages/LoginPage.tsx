import { useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';

export function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email'));
    const password = String(f.get('password'));
    try {
      const { accessToken } =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(email, String(f.get('name')), password);
      login(accessToken);
      queryClient.clear();
      navigate('/');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const input = 'w-full rounded-lg border border-stone-300 px-3 py-2';
  return (
    <section className="mx-auto max-w-sm">
      <h1 className="mb-6 text-2xl font-bold">{mode === 'login' ? 'Log in' : 'Create account'}</h1>
      <form onSubmit={onSubmit} className="space-y-4">
        {mode === 'register' && (
          <label className="block">
            Name
            <input name="name" required className={input} />
          </label>
        )}
        <label className="block">
          Email
          <input name="email" type="email" required className={input} />
        </label>
        <label className="block">
          Password
          <input name="password" type="password" required minLength={6} className={input} />
        </label>
        {error && <p className="text-red-600">{error}</p>}
        <button type="submit" className="w-full rounded-lg bg-stone-900 py-2.5 text-white">
          {mode === 'login' ? 'Log in' : 'Sign up'}
        </button>
      </form>
      <button
        className="mt-4 text-sm text-stone-600 underline"
        onClick={() => {
          setMode(mode === 'login' ? 'register' : 'login');
          setError(null);
        }}
      >
        {mode === 'login' ? 'No account? Sign up' : 'Have an account? Log in'}
      </button>
    </section>
  );
}
