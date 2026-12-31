import { useEffect, useState, type FormEvent } from 'react';
import { ChartNoAxesCombined, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, type ProgressSummary } from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';
import ProgressBar from '../components/ProgressBar';

type Level = 'beginner' | 'intermediate' | 'advanced' | 'expert';
type Status = 'not_started' | 'in_progress' | 'completed';

export default function ProgressPage() {
  const [summary, setSummary] = useState<ProgressSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [skillName, setSkillName] = useState('');
  const [currentLevel, setCurrentLevel] = useState<Level>('beginner');
  const [targetLevel, setTargetLevel] = useState<Level>('intermediate');
  const [status, setStatus] = useState<Status>('in_progress');
  const [completion, setCompletion] = useState(50);
  const [notes, setNotes] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getProgress();
      setSummary(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load progress.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api.upsertProgress({
        skill_name: skillName.trim(),
        current_level: currentLevel,
        target_level: targetLevel,
        status,
        completion_percentage: status === 'completed' ? 100 : completion,
        notes: notes.trim() || undefined,
      });
      setSkillName('');
      setNotes('');
      setSuccess('Skill progress saved.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save progress.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError('');
    setSuccess('');
    try {
      await api.deleteProgress(id);
      setSuccess('Progress record deleted.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.');
    }
  }

  if (loading) return <LoadingPanel text="Loading skill progress..." />;

  const chartData = (summary?.records || []).slice(0, 10).map((r) => ({
    name: r.skill_name.length > 12 ? `${r.skill_name.slice(0, 12)}…` : r.skill_name,
    completion: r.completion_percentage,
  }));

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / PROGRESS</div>
          <h1>Progress tracking</h1>
          <p>Monitor your completion percentage, proficiency growth, and assessment attempts.</p>
        </div>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      <div className="stat-grid">
        <article className="stat-card">
          <div className="stat-head"><span>COMPLETED</span><CheckCircle2 size={16} /></div>
          <strong>{summary?.completed ?? 0}</strong>
          <small>of {summary?.total_skills ?? 0} tracked skills</small>
        </article>
        <article className="stat-card">
          <div className="stat-head"><span>IN PROGRESS</span><ChartNoAxesCombined size={16} /></div>
          <strong>{summary?.in_progress ?? 0}</strong>
          <small>{summary?.average_completion_percentage ?? 0}% average completion</small>
          <ProgressBar value={summary?.average_completion_percentage ?? 0} />
        </article>
        <article className="stat-card">
          <div className="stat-head"><span>ASSESSMENT ATTEMPTS</span></div>
          <strong>{summary?.assessment_attempts_count ?? 0}</strong>
          <small>Server-graded skill quizzes</small>
        </article>
      </div>

      <section className="panel" style={{ marginBottom: '18px' }}>
        <div className="panel-heading">
          <div>
            <div className="eyebrow">LOG PROGRESS</div>
            <h3>Add or update a skill</h3>
          </div>
          <Plus size={18} color="#9c8a6b" />
        </div>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700 }}>
              Skill name
              <input value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="e.g., Docker" required style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700 }}>
              Current level
              <select value={currentLevel} onChange={(e) => setCurrentLevel(e.target.value as Level)} style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700 }}>
              Target level
              <select value={targetLevel} onChange={(e) => setTargetLevel(e.target.value as Level)} style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700 }}>
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value as Status)} style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }}>
                <option value="not_started">Not started</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700 }}>
              Completion %
              <input type="number" min={0} max={100} value={status === 'completed' ? 100 : completion} disabled={status === 'completed'} onChange={(e) => setCompletion(Number(e.target.value))} style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 700 }}>
              Notes
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note" style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line)', fontWeight: 400 }} />
            </label>
          </div>
          <div>
            <button type="submit" className="btn btn-amber" disabled={saving}>
              {saving ? 'Saving...' : 'Save skill progress'}
            </button>
          </div>
        </form>
      </section>

      {chartData.length > 0 && (
        <section className="panel" style={{ marginBottom: '18px' }}>
          <div className="panel-heading">
            <div>
              <div className="eyebrow">VISUALIZATION</div>
              <h3>Completion by skill</h3>
            </div>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8e4da" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="completion" fill="#d99a36" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {!summary || summary.records.length === 0 ? (
        <EmptyPanel
          icon={<ChartNoAxesCombined size={24} />}
          title="No progress records yet"
          description="Add a skill above to track completion percentage and target proficiency over time."
        />
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">RECORDS</div>
              <h3>Tracked skills</h3>
            </div>
          </div>
          {summary.records.map((r) => (
            <div className="task-row" key={r.id}>
              <div className="task-copy">
                <b>{r.skill_name}</b>
                <small>{r.current_level} → {r.target_level}{r.notes ? ` · ${r.notes}` : ''}</small>
                <div style={{ maxWidth: '240px', marginTop: '4px' }}>
                  <ProgressBar value={r.completion_percentage} />
                </div>
              </div>
              <span className={`status-pill ${r.status === 'completed' ? 'progress' : r.status === 'in_progress' ? 'improve' : 'next'}`}>
                {r.completion_percentage}%
              </span>
              <button
                type="button"
                className="btn btn-outline btn-small"
                onClick={() => {
                  setSkillName(r.skill_name);
                  setCurrentLevel(r.current_level);
                  setTargetLevel(r.target_level);
                  setStatus(r.status);
                  setCompletion(r.completion_percentage);
                  setNotes(r.notes || '');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label={`Edit ${r.skill_name}`}
              >
                <Pencil size={13} />
              </button>
              <button type="button" className="btn btn-outline btn-small" onClick={() => void handleDelete(r.id)} aria-label="Delete progress record">
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
