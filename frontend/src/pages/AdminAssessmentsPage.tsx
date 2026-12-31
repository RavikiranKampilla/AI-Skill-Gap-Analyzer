import { useEffect, useState, type FormEvent } from 'react';
import { ClipboardList, Eye, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  api,
  type AssessmentAdminDetail,
  type AssessmentQuestionInput,
  type AssessmentSummary,
  type JobRole,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

function emptyQuestion(): AssessmentQuestionInput {
  return {
    question: '',
    options: ['', '', '', ''],
    correct_index: 0,
    skill_name: '',
    explanation: '',
  };
}

export default function AdminAssessmentsPage() {
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState<AssessmentAdminDetail | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [jobRoleSlug, setJobRoleSlug] = useState('');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [questions, setQuestions] = useState<AssessmentQuestionInput[]>([emptyQuestion()]);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [assessRes, rolesRes] = await Promise.all([
        api.listAssessments(),
        api.listJobRoles({ pageSize: 100 }),
      ]);
      setAssessments(assessRes.data);
      setRoles(rolesRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function openCreate() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setJobRoleSlug('');
    setDifficulty('intermediate');
    setDurationMinutes(15);
    setQuestions([emptyQuestion()]);
    setFormOpen(true);
    setError('');
  }

  async function openView(item: AssessmentSummary) {
    setLoadingEdit(true);
    setError('');
    try {
      const res = await api.getAssessmentForAdmin(item.id);
      setViewing(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessment details.');
    } finally {
      setLoadingEdit(false);
    }
  }

  async function openEdit(item: AssessmentSummary) {
    setLoadingEdit(true);
    setError('');
    try {
      const res = await api.getAssessmentForAdmin(item.id);
      const full = res.data;
      setEditingId(full.id);
      setTitle(full.title);
      setDescription(full.description);
      setJobRoleSlug(full.job_role_slug || '');
      setDifficulty(full.difficulty);
      setDurationMinutes(full.duration_minutes);
      setQuestions(
        full.questions.length > 0
          ? full.questions.map((q) => ({
              question: q.question,
              options: [...q.options],
              correct_index: q.correct_index,
              skill_name: q.skill_name,
              explanation: q.explanation,
            }))
          : [emptyQuestion()]
      );
      setFormOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessment details.');
    } finally {
      setLoadingEdit(false);
    }
  }

  function updateQuestion(idx: number, patch: Partial<AssessmentQuestionInput>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function updateOption(qIdx: number, optIdx: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? { ...q, options: q.options.map((opt, oi) => (oi === optIdx ? value : opt)) }
          : q
      )
    );
  }

  function addOption(qIdx: number) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === qIdx && q.options.length < 6 ? { ...q, options: [...q.options, ''] } : q))
    );
  }

  function removeOption(qIdx: number, optIdx: number) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx || q.options.length <= 2) return q;
        const nextOpts = q.options.filter((_, oi) => oi !== optIdx);
        const nextCorrect = q.correct_index >= nextOpts.length ? 0 : q.correct_index;
        return { ...q, options: nextOpts, correct_index: nextCorrect };
      })
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleanedQuestions = questions.map((q) => ({
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()).filter(Boolean),
      correct_index: q.correct_index,
      skill_name: q.skill_name.trim(),
      explanation: q.explanation.trim(),
    }));

    for (let i = 0; i < cleanedQuestions.length; i += 1) {
      const q = cleanedQuestions[i];
      if (q.question.length < 5) {
        setError(`Question ${i + 1} must be at least 5 characters.`);
        return;
      }
      if (q.options.length < 2) {
        setError(`Question ${i + 1} needs at least 2 non-empty options.`);
        return;
      }
      if (q.correct_index >= q.options.length) {
        setError(`Question ${i + 1} correct option index is out of range.`);
        return;
      }
      if (!q.skill_name || q.explanation.length < 5) {
        setError(`Question ${i + 1} requires a skill name and explanation (5+ characters).`);
        return;
      }
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        job_role_slug: jobRoleSlug || null,
        difficulty,
        duration_minutes: Math.min(180, Math.max(1, Number(durationMinutes) || 15)),
        questions: cleanedQuestions,
      };
      if (editingId) {
        await api.updateAssessment(editingId, payload);
        setSuccess(`Updated assessment "${payload.title}".`);
      } else {
        await api.createAssessment(payload);
        setSuccess(`Created assessment "${payload.title}".`);
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save assessment.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: AssessmentSummary) {
    if (!window.confirm(`Delete assessment "${item.title}"?`)) return;
    setError('');
    setSuccess('');
    try {
      await api.deleteAssessment(item.id);
      setSuccess(`Deleted "${item.title}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete assessment.');
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION / ASSESSMENTS</div>
          <h1>Assessment management</h1>
          <p>Create, edit, and delete skill tests along with questions, answer keys, and explanations.</p>
        </div>
        <button type="button" className="btn btn-amber" onClick={openCreate}>
          <Plus size={16} /> Add assessment
        </button>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      {formOpen && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <h3>{editingId ? `Edit: ${title}` : 'Create assessment'}</h3>
            <button type="button" className="icon-btn" onClick={() => setFormOpen(false)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <label className="admin-field">
                Assessment title
                <input className="admin-input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} />
              </label>
              <label className="admin-field">
                Linked job role (optional)
                <select className="admin-input" value={jobRoleSlug} onChange={(e) => setJobRoleSlug(e.target.value)}>
                  <option value="">General / unlinked</option>
                  {roles.map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-field">
                Difficulty
                <select className="admin-input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </label>
              <label className="admin-field">
                Duration (minutes)
                <input className="admin-input" type="number" min={1} max={180} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} required />
              </label>
            </div>

            <label className="admin-field">
              Description
              <textarea className="admin-input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} />
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow">QUESTIONS ({questions.length})</span>
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
                >
                  <Plus size={13} /> Add question
                </button>
              </div>

              {questions.map((q, qIdx) => (
                <div
                  key={qIdx}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '8px',
                    padding: '14px',
                    background: '#faf8f2',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '13px' }}>Question {qIdx + 1}</strong>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 2fr) minmax(140px, 1fr)', gap: '10px' }}>
                    <label className="admin-field">
                      Prompt
                      <input
                        className="admin-input"
                        value={q.question}
                        onChange={(e) => updateQuestion(qIdx, { question: e.target.value })}
                        required
                        minLength={5}
                        placeholder="Question text..."
                      />
                    </label>
                    <label className="admin-field">
                      Skill tested
                      <input
                        className="admin-input"
                        value={q.skill_name}
                        onChange={(e) => updateQuestion(qIdx, { skill_name: e.target.value })}
                        required
                        placeholder="e.g. FastAPI"
                      />
                    </label>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#64645c' }}>
                        Options (select the correct answer)
                      </span>
                      {q.options.length < 6 && (
                        <button type="button" className="btn btn-outline btn-small" onClick={() => addOption(qIdx)}>
                          + Option
                        </button>
                      )}
                    </div>
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correct_index === optIdx}
                          onChange={() => updateQuestion(qIdx, { correct_index: optIdx })}
                          aria-label={`Mark option ${optIdx + 1} as correct`}
                        />
                        <input
                          className="admin-input"
                          value={opt}
                          onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                          placeholder={`Option ${optIdx + 1}`}
                          required
                        />
                        {q.options.length > 2 && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => removeOption(qIdx, optIdx)}
                            aria-label="Remove option"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <label className="admin-field">
                    Explanation
                    <input
                      className="admin-input"
                      value={q.explanation}
                      onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                      required
                      minLength={5}
                      placeholder="Explain why the correct option is right..."
                    />
                  </label>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" className="btn btn-amber" disabled={saving}>
                {saving ? 'Saving...' : 'Save assessment'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="panel">
        {loading ? (
          <LoadingPanel text="Loading skill assessments..." />
        ) : assessments.length === 0 ? (
          <EmptyPanel
            icon={<ClipboardList size={22} />}
            title="No assessments found"
            description="Create a skill assessment test to let users benchmark their proficiency."
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>ASSESSMENT</th>
                  <th style={{ padding: '10px 8px' }}>ROLE LINK</th>
                  <th style={{ padding: '10px 8px' }}>DIFFICULTY</th>
                  <th style={{ padding: '10px 8px' }}>LENGTH</th>
                  <th style={{ padding: '10px 8px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {assessments.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '11px 8px' }}>
                      <b>{item.title}</b>
                      <br />
                      <small style={{ color: '#77776f' }}>
                        {(item.description || '').slice(0, 72)}
                        {(item.description || '').length > 72 ? '…' : ''}
                      </small>
                    </td>
                    <td style={{ padding: '11px 8px', color: '#64645c' }}>
                      {item.job_role_slug || 'General'}
                    </td>
                    <td style={{ padding: '11px 8px' }}>
                      <span className="status-pill next">{item.difficulty}</span>
                    </td>
                    <td style={{ padding: '11px 8px', color: '#55564f', whiteSpace: 'nowrap' }}>
                      {item.question_count} Qs · {item.duration_minutes} min
                    </td>
                    <td style={{ padding: '11px 8px', display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        disabled={loadingEdit}
                        onClick={() => void openView(item)}
                        aria-label={`View ${item.title}`}
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        disabled={loadingEdit}
                        onClick={() => void openEdit(item)}
                        aria-label={`Edit ${item.title}`}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void handleDelete(item)}
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {viewing && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Assessment details"
          onClick={() => setViewing(null)}
        >
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="panel-heading" style={{ marginBottom: '12px' }}>
              <div>
                <div className="eyebrow">
                  {viewing.difficulty.toUpperCase()} · {viewing.duration_minutes} MIN · {viewing.job_role_slug || 'GENERAL'}
                </div>
                <h3>{viewing.title}</h3>
                <small className="muted">{viewing.description}</small>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setViewing(null)}
                aria-label="Close assessment details"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {viewing.questions.map((q) => (
                <div
                  key={q.index}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '8px',
                    padding: '12px',
                    background: '#faf8f2',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
                    <b style={{ fontSize: '13px' }}>Q{q.index + 1}. {q.question}</b>
                    <span className="admin-chip">{q.skill_name}</span>
                  </div>
                  <ul style={{ margin: '0 0 6px', paddingLeft: '18px', fontSize: '12px', lineHeight: 1.6 }}>
                    {q.options.map((opt, optIdx) => (
                      <li
                        key={optIdx}
                        style={{
                          fontWeight: optIdx === q.correct_index ? 700 : 400,
                          color: optIdx === q.correct_index ? '#3f5f28' : '#46463e',
                        }}
                      >
                        {opt}{optIdx === q.correct_index ? ' ✓ (Correct)' : ''}
                      </li>
                    ))}
                  </ul>
                  <small className="muted"><b>Explanation:</b> {q.explanation}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
