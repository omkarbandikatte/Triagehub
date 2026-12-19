import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/AuthShell';
import Button from '../components/ui/Button';
import { Field, Input, PasswordInput } from '../components/ui/Input';
import { Alert } from '../components/ui/Feedback';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from ? `${location.state.from.pathname}${location.state.from.search || ''}` : '/dashboard';
  if (user) return <Navigate to={from} replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      await login(form);
      navigate(from, { replace: true });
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
      title="Welcome back"
      subtitle="Sign in to triage incidents and track issues."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-medium text-fg hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Alert error={error} />
        <Field label="Email" error={fieldErrors.email}>
          <Input type="email" autoComplete="email" autoFocus value={form.email} onChange={set('email')} placeholder="you@company.com" aria-invalid={Boolean(fieldErrors.email)} />
        </Field>
        <Field label="Password" error={fieldErrors.password}>
          <PasswordInput autoComplete="current-password" value={form.password} onChange={set('password')} placeholder="••••••••" aria-invalid={Boolean(fieldErrors.password)} />
        </Field>
        <Button variant="primary" size="lg" disabled={submitting} className="mt-1 w-full">
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}
