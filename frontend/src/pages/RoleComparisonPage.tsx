import { useEffect, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  api,
  type JobRole,
  type ResumeSummary,
  type RoleComparisonResponse,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel } from '../components/ApiState';

export default function RoleComparisonPage() {
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [resumeId, setResumeId] = useState('');
  const [includeProfile, setIncludeProfile] = useState(true);
  const [result, setResult] = useState<RoleComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [rolesRes, resumesRes] = await Promise.all([
          api.listJobRoles(),
          api.listResumes(),
        ]);
        if (!active) return;
        setRoles(rolesRes.data);
        setResumes(resumesRes.data);
        setSelectedSlugs(rolesRes.data.slice(0, 3).map((r) => r.slug));
        if (resumesRes.data.length > 0) setResumeId(resumesRes.data[0].id);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load roles.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function toggleRole(slug: string) {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 5) return prev;
      return [...prev, slug];
    });
  }

  async function handleCompare() {
    if (selectedSlugs.length < 2) {
      setError('Select at least 2 roles (maximum 5) to compare.');
      return;
    }
    setRunning(true);
    setError('');
    try {
      const res = await api.compareRoles({
        job_role_ids: selectedSlugs,
        resume_id: resumeId || null,
        include_profile_skills: includeProfile,
      });
      setResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setRunning(false);
    }
  }

  if (loading) return <LoadingPanel text="Loading career roles..." />;

  const chartData = (result?.roles || []).map((r) => ({
    name: r.job_role_name.length > 14 ? `${r.job_role_name.slice(0, 14)}…` : r.job_role_name,
    readiness: r.readiness_score,
    required: r.required_match_percentage,
  }));

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / ROLE COMPARISON</div>
          <h1>Career role comparison</h1>
          <p>Compare your current skill readiness across 2 to 5 target roles side by side.</p>
        </div>
      </div>

      {error && <ErrorNotice message={error} />}

      <section className="panel" style={{ marginBottom: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
            Resume source
            <select
              value={resumeId}
              onChange={(e) => setResumeId(e.target.value)}
              style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
            >
              <option value="">Profile skills only</option>
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>{r.original_filename}</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', paddingTop: '20px', cursor: 'pointer' }}>
            <input type="checkbox" checked={includeProfile} onChange={(e) => setIncludeProfile(e.target.checked)} />
            Include profile skills
          </label>
        </div>

        <p style={{ fontSize: '12px', fontWeight: 700, margin: '8px 0' }}>
          Select 2–5 roles ({selectedSlugs.length} selected):
        </p>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
          {roles.map((r) => {
            const active = selectedSlugs.includes(r.slug);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => toggleRole(r.slug)}
                className={`btn btn-small ${active ? 'btn-amber' : 'btn-outline'}`}
              >
                {r.name}
              </button>
            );
          })}
        </div>

        <button type="button" className="btn btn-dark" onClick={() => void handleCompare()} disabled={running}>
          <GitCompareArrows size={15} /> {running ? 'Comparing...' : 'Compare selected roles'}
        </button>
      </section>

      {!result ? (
        <EmptyPanel
          icon={<GitCompareArrows size={24} />}
          title="No comparison yet"
          description="Pick 2 to 5 roles above and click Compare selected roles to find your strongest career fit."
        />
      ) : (
        <>
          <section className="hero-score" style={{ marginBottom: '18px' }}>
            <div>
              <div className="eyebrow">BEST FIT ROLE</div>
              <h2>{result.best_fit_role_name}</h2>
              <p>
                Evaluated {result.user_skill_count} user skills across {result.roles.length} roles.
                {result.shared_missing_skills.length > 0 && ` Shared missing skills: ${result.shared_missing_skills.join(', ')}.`}
              </p>
            </div>
            <div className="score-number">
              <strong>{Math.round(result.roles[0]?.readiness_score ?? 0)}<span>%</span></strong>
              <small>TOP FIT</small>
            </div>
          </section>

          <section className="panel" style={{ marginBottom: '18px' }}>
            <div className="panel-heading">
              <div>
                <div className="eyebrow">COMPARISON CHART</div>
                <h3>Readiness vs. required skill match</h3>
              </div>
            </div>
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8e4da" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="readiness" name="Readiness %" fill="#d99a36" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="required" name="Required %" fill="#252622" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="panel">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                    <th style={{ padding: '10px 8px' }}>ROLE</th>
                    <th style={{ padding: '10px 8px' }}>READINESS</th>
                    <th style={{ padding: '10px 8px' }}>MATCHED / PARTIAL / MISSING</th>
                    <th style={{ padding: '10px 8px' }}>TOP MISSING SKILLS</th>
                  </tr>
                </thead>
                <tbody>
                  {result.roles.map((r) => (
                    <tr key={r.job_role_id} style={{ borderBottom: '1px solid #f0ede6' }}>
                      <td style={{ padding: '12px 8px' }}><b>{r.job_role_name}</b><br /><small style={{ color: '#77776f' }}>{r.category}</small></td>
                      <td style={{ padding: '12px 8px' }}><span className="status-pill progress">{r.readiness_score}%</span></td>
                      <td style={{ padding: '12px 8px' }}>{r.matched_count} / {r.partial_count} / {r.missing_count}</td>
                      <td style={{ padding: '12px 8px', color: '#64645c' }}>{r.top_missing_skills.join(', ') || 'None'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
