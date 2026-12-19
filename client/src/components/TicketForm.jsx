import { useEffect, useMemo, useState } from 'react';
import { projectsApi } from '../api';
import { PRIORITIES, PRIORITY_LABELS } from '../constants';
import Button from './ui/Button';
import { Field, Input, Select, Textarea } from './ui/Input';
import { Alert } from './ui/Feedback';
import { Label } from './ui/Badges';

const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

/**
 * Create or edit an issue. Assignee options come from the selected project's
 * members, because the server only accepts members as assignees.
 */
export default function TicketForm({ initial, projects, defaultProjectId, onSubmit, onCancel }) {
  const isEdit = Boolean(initial?._id);
  const [form, setForm] = useState({
    project: initial?.project?._id || defaultProjectId || projects[0]?._id || '',
    title: initial?.title || '',
    description: initial?.description || '',
    priority: initial?.priority || 'medium',
    assignee: initial?.assignee?._id || '',
    dueDate: toDateInput(initial?.dueDate),
    tags: (initial?.tags || []).join(', '),
  });
  const [members, setMembers] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!form.project) return undefined;
    let cancelled = false;
    projectsApi
      .get(form.project)
      .then((r) => !cancelled && setMembers(r.data.members))
      .catch(() => !cancelled && setMembers([]));
    return () => {
      cancelled = true;
    };
  }, [form.project]);

  const tags = useMemo(() => [...new Set(form.tags.split(',').map((t) => t.trim()).filter(Boolean))], [form.tags]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.project) local.project = 'Choose a project';
    if (form.title.trim().length < 5) local.title = 'At least 5 characters';
    if (tags.length > 10) local.tags = 'At most 10 labels';
    if (tags.some((t) => t.length > 24)) local.tags = 'Each label must be 24 characters or fewer';
    setErrors(local);
    if (Object.keys(local).length) return;

    const payload = {
      title: form.title.trim(),
      description: form.description,
      priority: form.priority,
      assignee: form.assignee || null,
      dueDate: form.dueDate || null,
      tags,
    };
    if (!isEdit) payload.project = form.project;

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err);
      setErrors(err.fieldErrors?.() || {});
      setSubmitting(false);
    }
  };

  // Ctrl/Cmd+Enter submits from anywhere in the form, like GitHub and Linear.
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
  };

  return (
    <form onSubmit={submit} onKeyDown={onKeyDown} className="flex flex-col gap-4" noValidate>
      <Alert error={error} />
      {!isEdit && (
        <Field label="Project" error={errors.project}>
          <Select value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value, assignee: '' })}>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>{p.key} · {p.name}</option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Title" error={errors.title}>
        <Input
          value={form.title}
          onChange={set('title')}
          maxLength={160}
          placeholder="Checkout fails with 502 for EU users"
          className="text-base"
          autoFocus
          aria-invalid={Boolean(errors.title)}
        />
      </Field>
      <Field label="Description" error={errors.description}>
        <Textarea
          rows={6}
          value={form.description}
          onChange={set('description')}
          maxLength={5000}
          placeholder={'Steps to reproduce\n1. …\n\nExpected / actual behaviour, impact…'}
        />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Priority" error={errors.priority}>
          <Select value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </Select>
        </Field>
        <Field label="Assignee" error={errors.assignee}>
          <Select value={form.assignee} onChange={set('assignee')}>
            <option value="">Unassigned</option>
            {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
          </Select>
        </Field>
        <Field label="Due date" error={errors.dueDate}>
          <Input type="date" value={form.dueDate} onChange={set('dueDate')} />
        </Field>
      </div>
      <Field label="Labels" error={errors.tags} hint="Comma separated">
        <Input value={form.tags} onChange={set('tags')} placeholder="backend, payments" />
      </Field>
      {tags.length > 0 && (
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {tags.map((t) => <Label key={t} name={t} />)}
        </div>
      )}
      <div className="flex items-center justify-between border-t border-line pt-4">
        <span className="text-xs text-faint">Ctrl + Enter to save</span>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button variant="primary" disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create issue'}
          </Button>
        </div>
      </div>
    </form>
  );
}
