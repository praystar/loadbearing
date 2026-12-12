import { useState } from 'react';
import { request } from '../api.js';
import { ConfirmButton } from '../components/ConfirmButton.jsx';
import { Field } from '../components/Field.jsx';
import { PageState } from '../components/PageState.jsx';
import { SubmitForm } from '../components/SubmitForm.jsx';
import { useApi } from '../hooks/useApi.js';
import { useForm } from '../hooks/useForm.js';
import { stepLines, validateWorkflow } from '../utils/validate.js';

/** Writes a new workflow, or changes one of your own when `workflow` is given. */
function WorkflowForm({ workflow, onSaved, onCancel }) {
  const form = useForm({
    initial: { name: workflow?.name ?? '', steps: workflow?.steps.join('\n') ?? '' },
    validate: validateWorkflow,
    submit: async ({ name, steps }) => {
      const body = { name: name.trim(), steps: stepLines(steps) };
      await request(workflow ? `/workflows/${workflow._id}` : '/workflows', {
        method: workflow ? 'PUT' : 'POST',
        body,
      });
      onSaved();
    },
  });

  return (
    <SubmitForm form={form} label={workflow ? 'Save changes' : 'Save workflow'}>
      <Field label="Name" maxLength={80} {...form.field('name')} />
      <Field
        as="textarea"
        rows="6"
        label="Steps"
        hint="One step per line, in the order they are done."
        {...form.field('steps')}
      />
      {onCancel ? <button type="button" onClick={onCancel}>Cancel</button> : null}
    </SubmitForm>
  );
}

function Workflow({ workflow, onEdit, onDeleted }) {
  const { _id, name, steps, owner, isMine } = workflow;
  return (
    <li className="workflow">
      <h3>{name}</h3>
      <span className="meta">By {isMine ? 'you' : owner} · {steps.length} {steps.length === 1 ? 'step' : 'steps'}</span>
      <ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      {isMine ? (
        <div className="actions">
          <button type="button" onClick={onEdit}>Edit</button>
          <ConfirmButton
            label="Delete"
            name={`Delete ${name}`}
            confirm="Delete workflow"
            cancel="Keep it"
            action={async () => {
              await request(`/workflows/${_id}`, { method: 'DELETE' });
              onDeleted();
            }}
          />
        </div>
      ) : null}
    </li>
  );
}

export function Workflows() {
  const { data, error, reload } = useApi('/workflows');
  const [editing, setEditing] = useState(null);
  // A new key empties the form after each save.
  const [formKey, setFormKey] = useState(0);
  if (!data) return <PageState error={error} reload={reload} />;

  const saved = () => {
    setEditing(null);
    setFormKey((key) => key + 1);
    reload();
  };

  return (
    <>
      <div className="page-head"><h1>Workflows</h1></div>
      <p className="hint">
        A workflow is the list of steps that fixes something. Link one to an assumption, and when the
        assumption breaks, its steps become a repair checklist.
      </p>
      <div className="columns">
        <section>
          <h2>The team's workflows</h2>
          {data.length ? (
            <ul className="workflows">
              {data.map((workflow) => (
                <Workflow
                  key={workflow._id}
                  workflow={workflow}
                  onEdit={() => setEditing(workflow)}
                  onDeleted={reload}
                />
              ))}
            </ul>
          ) : (
            <p className="empty">No workflows yet.</p>
          )}
        </section>
        <section>
          <h2>{editing ? `Change “${editing.name}”` : 'Write a workflow'}</h2>
          <div className="panel">
            <WorkflowForm
              key={editing?._id ?? `new-${formKey}`}
              workflow={editing}
              onSaved={saved}
              onCancel={editing ? () => setEditing(null) : null}
            />
          </div>
        </section>
      </div>
    </>
  );
}
