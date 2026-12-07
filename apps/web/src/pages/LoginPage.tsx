import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';

export function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const { login } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const submit = useMutation({
    mutationFn: (f: FormData) => {
      const email = String(f.get('email'));
      const password = String(f.get('password'));
      return mode === 'login'
        ? api.login(email, password)
        : api.register(email, String(f.get('name')), password);
    },
    onSuccess: ({ accessToken }) => {
      login(accessToken);
      queryClient.clear();
      navigate('/');
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit.mutate(new FormData(e.currentTarget));
  }

  const isLogin = mode === 'login';
  const label = 'flex flex-col gap-1.5 text-sm font-semibold';
  const input = 'h-12 rounded-full border-2 border-field bg-mist px-4.5 text-base font-normal';
  return (
    <section className="mx-auto flex max-w-sm flex-col gap-4 rounded-2xl bg-surface p-9">
      <h1 className="text-3xl font-extrabold tracking-tight">{isLogin ? 'Log in' : 'Create account'}</h1>
      <form onSubmit={onSubmit} className="flex flex-col gap-4.5">
        {!isLogin && (
          <label className={label}>
            Name
            <input name="name" required autoComplete="name" className={input} />
          </label>
        )}
        <label className={label}>
          Email
          <input name="email" type="email" required autoComplete="email" className={input} />
        </label>
        <label className={label}>
          Password
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            className={input}
          />
        </label>
        {submit.error && (
          <p role="alert" className="text-sm text-danger">
            {submit.error.message}
          </p>
        )}
        <button
          type="submit"
          className="h-13 rounded-full bg-ink font-bold text-white hover:bg-ink/90 disabled:opacity-40 transition duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
          disabled={submit.isPending}
        >
          {isLogin ? 'Log in' : 'Create account'}
        </button>
      </form>
      <button
        type="button"
        className="self-center py-2 text-sm underline"
        onClick={() => {
          setMode(isLogin ? 'register' : 'login');
          submit.reset();
        }}
      >
        {isLogin ? 'Create an account' : 'I already have an account'}
      </button>
    </section>
  );
}
