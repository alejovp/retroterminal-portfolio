import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginWithPassword } from '@/services/admin';
import { markLoggedIn } from '@/services/admin-cache';
import { loginErrorLine } from '@/services/error-line';
import { Alert } from '@/components/shared/Alert/Alert';
import { Button } from '@/components/shared/Button/Button';
import { Panel } from '@/components/shared/Panel/Panel';
import { TextField } from '@/components/shared/TextField/TextField';

export const PasswordLogin: React.FC = () => {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const login = useMutation({
    mutationFn: loginWithPassword,
    onMutate: () => setError(''),
    onSuccess: () => markLoggedIn(queryClient),
    onError: (err) => setError(loginErrorLine(err)),
    onSettled: () => setPassword(''),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login.mutate(password);
  };

  return (
    <div className="flex flex-col items-center justify-center h-[50vh] font-terminal">
      <Panel
        color="danger"
        title="RESTRICTED_AREA"
        className="min-w-[300px] max-w-md w-full"
      >
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          {error && <Alert tone="error">{error}</Alert>}
          <TextField
            id="admin-password"
            label="SECURITY_KEY"
            hint="PASSWORD"
            color="danger"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={256}
            autoFocus
          />
          <Button
            type="submit"
            color="danger"
            fullWidth
            className="mt-2"
            disabled={login.isPending || password.length === 0}
          >
            AUTHENTICATE
          </Button>
        </form>
      </Panel>
    </div>
  );
};
