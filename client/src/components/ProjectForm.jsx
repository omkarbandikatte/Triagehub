import { useState } from 'react';
import { Check } from 'lucide-react';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import { Field, Input, Textarea } from './ui/Input';
import { Alert } from './ui/Feedback';
import { cn } from '../lib/utils';

/**
 * Create or edit a project. The key can't change after creation because
 * every issue reference ("API-12") is built from it.
 */
export default function ProjectForm({ initial, users, currentUserId, onSubmit, onCancel }) {
  const isEdit = Boolean(initial?._id);
  const [form, setForm] = useState({
    key: initial?.key || '',
    name: initial?.name || '',
    description: initial?.description || '',
    members: (initial?.members || []).map((m) => m._id),
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const ownerId = initial?.owner?._id || currentUserId;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleMember = (id) =>
    setForm((f) => ({
      ...f,
      members: f.members.includes(id) ? f.members.filter((m) => m !== id) : [...f.members, id],
    }));

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!isEdit && !/^[A-Za-z][A-Za-z0-9]{1,9}$/.test(form.key)) local.key = '2–10 letters/digits, starting with a letter';
    if (form.name.trim().length < 3) local.name = 'At least 3 characters';
    setErrors(local);
    if (Object.keys(local).length) return;

    setSubmitting(true);
    setError(null);
    try {
      const { key, ...rest } = form;
      await onSubmit(isEdit ? rest : { key, ...rest });
    } catch (err) {
      setError(err);
      setErrors(err.fieldErrors?.() || {});
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Alert error={error} />
      <div className="grid grid-cols-[120px_1fr] gap-3">
        <Field label="Key" error={errors.key} hint={isEdit ? 'Locked' : 'e.g. API'}>
          <Input
            value={form.key}
            onChange={(e) => setForm({ ...form, key: e.target.value.toUpperCase() })}
            disabled={isEdit}
            maxLength={10}
            placeholder="API"
            className="font-mono uppercase"
            aria-invalid={Boolean(errors.key)}
            autoFocus={!isEdit}
          />
        </Field>
        <Field label="Name" error={errors.name}>
          <Input value={form.name} onChange={set('name')} maxLength={120} placeholder="Public API" aria-invalid={Boolean(errors.name)} />
        </Field>
      </div>
      <Field label="Description" error={errors.description}>
        <Textarea rows={3} value={form.description} onChange={set('description')} maxLength={1000} placeholder="What does this project cover?" />
      </Field>

      <div>
        <div className="mb-1.5 text-xs font-medium text-muted">Members</div>
        <div className="max-h-52 overflow-y-auto rounded-md border border-line">
          {users.map((u) => {
            const isOwner = u._id === ownerId;
            const checked = isOwner || form.members.includes(u._id);
            return (
              <button
                type="button"
                key={u._id}
                disabled={isOwner}
                onClick={() => toggleMember(u._id)}
                aria-pressed={checked}
                className="flex w-full items-center gap-3 border-b border-line px-3 py-2 text-left last:border-b-0 hover:bg-hover/60 disabled:cursor-default"
              >
                <span
                  className={cn(
                    'flex size-4 items-center justify-center rounded border',
                    checked ? 'border-accent bg-accent text-white' : 'border-line-strong'
                  )}
                >
                  {checked && <Check className="size-3" strokeWidth={3} />}
                </span>
                <Avatar user={u} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{u.name}</span>
                  <span className="block truncate text-xs text-faint">{u.email}</span>
                </span>
                {isOwner && <span className="text-xs text-faint">Owner</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button variant="primary" disabled={submitting}>
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create project'}
        </Button>
      </div>
    </form>
  );
}
