import { type FC, type FormEvent, useState } from 'react';
import { Field, Label } from '@headlessui/react';
import { Button } from '../shared/Button';
import { TextInput } from '../shared/TextInput';
import { CTA_CLASS, CTA_SHADOW } from './auth-cta';

interface LoginFormProps {
  onSubmit: (username: string, password: string) => void;
  /** Shows the in-button spinner + "Conectando…" label while connecting. */
  busy?: boolean;
}

export const LoginForm: FC<LoginFormProps> = ({ onSubmit, busy = false }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(username, password);
    setPassword('');
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[15px]">
      <Field className="flex flex-col gap-[5px]">
        <Label className="block text-xs font-medium text-gray-400">Nome de usuário</Label>
        <TextInput
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          className="w-full"
          placeholder="Usuário"
        />
      </Field>

      <Field className="flex flex-col gap-[5px]">
        <Label className="block text-xs font-medium text-gray-400">Senha</Label>
        <TextInput
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className="w-full"
          placeholder="Senha"
        />
      </Field>

      <Button
        type="submit"
        fullWidth
        busy={busy}
        className={`mt-[3px] ${CTA_CLASS}`}
        style={CTA_SHADOW}
      >
        {busy ? 'Conectando…' : 'Conectar'}
      </Button>
    </form>
  );
};
