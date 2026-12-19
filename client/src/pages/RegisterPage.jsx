import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/AuthShell';
import Button from '../components/ui/Button';
import { Field, Input, PasswordInput } from '../components/ui/Input';
import { Alert } from '../components/ui/Feedback';

// Mirrors the server rules for instant feedback; the server still validates.
function validate({ name, email, password, confirm }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email';
  if (password.length < 8) errors.password = 'At least 8 characters';
  else if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) errors.password = 'Use letters and numbers';
  if (confirm !== password) errors.confirm = 'Passwords do not match';
  return errors;
}

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    setError(null);
    try {
      const { confirm, ...data } = form; // eslint-disable-line no-unused-vars
      await register(data);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err);
      setFieldErrors(err.fieldErrors?.() || {});
    } finally {
      setSubmitting(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <AuthShell
      title="Create your workspace"
      subtitle="The first account becomes the workspace admin."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-fg hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Alert error={error} />
        <Field label="Full name" error={fieldErrors.name}>
          <Input autoComplete="name" autoFocus value={form.name} onChange={set('name')} placeholder="Ada Lovelace" aria-invalid={Boolean(fieldErrors.name)} />
        </Field>
        <Field label="Email" error={fieldErrors.email}>
          <Input type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@company.com" aria-invalid={Boolean(fieldErrors.email)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Password" error={fieldErrors.password}>
            <PasswordInput autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={Boolean(fieldErrors.password)} />
          </Field>
          <Field label="Confirm" error={fieldErrors.confirm}>
            <PasswordInput autoComplete="new-password" value={form.confirm} onChange={set('confirm')} aria-invalid={Boolean(fieldErrors.confirm)} />
          </Field>
        </div>
        <p className="-mt-1 text-xs text-faint">8+ characters with letters and numbers.</p>
        <Button variant="primary" size="lg" disabled={submitting} className="w-full">
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}
