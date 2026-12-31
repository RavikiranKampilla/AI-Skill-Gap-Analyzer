import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  Download,
  FileText,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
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
  type SkillGapAnalysis,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

export default function AnalysisPage() {
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [targetMode, setTargetMode] = useState<'role' | 'jd'>('role');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [selectedRoleSlug, setSelectedRoleSlug] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [includeProfile, setIncludeProfile] = useState(true);
  const [useSemantic, setUseSemantic] = useState(false);
  const [analysis, setAnalysis] = useState<SkillGapAnalysis | null>(null);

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
        if (rolesRes.data.length > 0) setSelectedRoleSlug(rolesRes.data[0].slug);
        if (resumesRes.data.length > 0) setSelectedResumeId(resumesRes.data[0].id);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load job roles or resumes.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleAnalyze(event: FormEvent) {
    event.preventDefault();
    if (!selectedResumeId && !includeProfile) {
      setError('Select an uploaded resume or include your profile skills.');
      return;
    }
    setRunning(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.runSkillGap({
        resume_id: selectedResumeId || null,
        job_role_id: targetMode === 'role' ? selectedRoleSlug : null,
        job_description: targetMode === 'jd' ? jobDescription : null,
        job_title: targetMode === 'jd' ? jobTitle.trim() || 'Custom Job Description' : null,
        include_profile_skills: includeProfile,
        use_semantic: useSemantic,
      });
      setAnalysis(res.data);
      setSuccess('Skill gap analysis completed and saved to your history.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Skill gap analysis failed.');
    } finally {
      setRunning(false);
    }
  }

  if (loading) return <LoadingPanel text="Loading job roles and resumes..." />;

  const selectedRole = roles.find((r) => r.slug === selectedRoleSlug);
  const categoryChart = (analysis?.category_breakdown || []).map((c) => ({
    name: c.category.length > 14 ? `${c.category.slice(0, 14)}…` : c.category,
    readiness: c.readiness_percentage,
  }));

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / ROLE &amp; GAP</div>
          <h1>Skill gap analysis</h1>
          <p>Compare your resume and profile skills against a catalog job role or a pasted job description.</p>
        </div>
        <Link to="/app/compare" className="btn btn-outline">
          Compare roles <ArrowRight size={15} />
        </Link>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      <section className="panel" style={{ marginBottom: '18px' }}>
        <form onSubmit={handleAnalyze} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Resume source
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              >
                <option value="">No resume (use profile skills only)</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.original_filename} ({r.word_count} words)
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
              Target type
              <select
                value={targetMode}
                onChange={(e) => setTargetMode(e.target.value as 'role' | 'jd')}
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
              >
                <option value="role">Catalog job role</option>
                <option value="jd">Custom job description</option>
              </select>
            </label>
          </div>

          {targetMode === 'role' ? (
            <div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
                Target job role
                <select
                  value={selectedRoleSlug}
                  onChange={(e) => setSelectedRoleSlug(e.target.value)}
                  required
                  style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.slug}>
                      {r.name} — {r.category} ({r.experience_level})
                    </option>
                  ))}
                </select>
              </label>
              {selectedRole && (
                <p className="muted" style={{ marginTop: '8px', marginBottom: 0 }}>
                  {selectedRole.description} ({selectedRole.required_skills.length} required · {selectedRole.preferred_skills.length} preferred skills)
                </p>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
                Job title
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g., Full-Stack Engineer"
                  style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 700 }}>
                Job description
                <textarea
                  rows={6}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste requirements and preferred qualifications here..."
                  required
                  minLength={20}
                  style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line)', fontSize: '13px', fontWeight: 400 }}
                />
              </label>
            </div>
          )}

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
              <input type="checkbox" checked={includeProfile} onChange={(e) => setIncludeProfile(e.target.checked)} />
              Include profile skills
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
              <input type="checkbox" checked={useSemantic} onChange={(e) => setUseSemantic(e.target.checked)} />
              Enable semantic similarity matching (slower on first run)
            </label>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-amber" disabled={running}>
              <BriefcaseBusiness size={15} /> {running ? 'Analyzing...' : 'Run skill gap analysis'}
            </button>
            {resumes.length === 0 && (
              <Link to="/app/resume" className="btn btn-outline">
                <FileText size={15} /> Upload a resume
              </Link>
            )}
          </div>
        </form>
      </section>

      {!analysis ? (
        <EmptyPanel
          icon={<BriefcaseBusiness size={24} />}
          title="No analysis generated yet"
          description="Select a resume or profile skills and target role above to calculate your deterministic readiness and skill gap scores."
        />
      ) : (
        <>
          <section className="hero-score" style={{ marginBottom: '18px' }}>
            <div>
              <div className="eyebrow">ANALYSIS RESULT</div>
              <h2>{analysis.job_role_name}</h2>
              <p>
                Required match: {analysis.required_match_percentage}% · Preferred match: {analysis.preferred_match_percentage}% · Skill gap score: {analysis.skill_gap_score}%
              </p>
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginTop: '14px' }}>
                <Link to="/app/learning" className="score-link" style={{ marginTop: 0 }}>
                  <Sparkles size={14} /> Generate AI recommendations
                </Link>
                <button
                  type="button"
                  onClick={() => void api.downloadAnalysisPdf(analysis.id).catch((e) => setError(e.message))}
                  className="score-link"
                  style={{ marginTop: 0, background: 'none', border: 0, padding: 0 }}
                >
                  <Download size={14} /> Download PDF report
                </button>
              </div>
            </div>
            <div className="score-number">
              <strong>{Math.round(analysis.readiness_score)}<span>%</span></strong>
              <small>READY</small>
            </div>
          </section>

          <div className="stat-grid">
            <article className="stat-card">
              <div className="stat-head"><span>MATCHED</span></div>
              <strong>{analysis.matched_count}</strong>
              <small>Meet or exceed target proficiency</small>
            </article>
            <article className="stat-card">
              <div className="stat-head"><span>PARTIAL</span></div>
              <strong>{analysis.partial_count}</strong>
              <small>Present below required level</small>
            </article>
            <article className="stat-card">
              <div className="stat-head"><span>MISSING</span></div>
              <strong>{analysis.missing_count}</strong>
              <small>Not detected in resume/profile</small>
            </article>
          </div>

          {analysis.certifications && analysis.certifications.length > 0 && (
            <section className="panel" style={{ marginBottom: '18px' }}>
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">CERTIFICATIONS RECOGNIZED</div>
                  <h3>Credentials extracted from your resume ({analysis.certifications.length})</h3>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {analysis.certifications.map((cert) => (
                  <div
                    key={cert.normalized_name}
                    style={{
                      border: '1px solid var(--line)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      background: '#faf8f2',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                    }}
                  >
                    <strong style={{ fontSize: '13px' }}>{cert.name}</strong>
                    <small style={{ color: '#64645c', fontSize: '11px' }}>
                      {cert.issuer} · {cert.tier}
                      {cert.skill_name ? ` · Validates ${cert.skill_name}` : ''}
                    </small>
                  </div>
                ))}
              </div>
            </section>
          )}

          {categoryChart.length > 0 && (
            <section className="panel" style={{ marginBottom: '18px' }}>
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">CATEGORY BREAKDOWN</div>
                  <h3>Readiness by skill category</h3>
                </div>
              </div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8e4da" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="readiness" fill="#d99a36" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          <section className="panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">DETAILED MATRIX</div>
                <h3>Matched, partial, and missing skills</h3>
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                    <th style={{ padding: '10px 8px' }}>SKILL</th>
                    <th style={{ padding: '10px 8px' }}>CATEGORY</th>
                    <th style={{ padding: '10px 8px' }}>STATUS</th>
                    <th style={{ padding: '10px 8px' }}>TYPE</th>
                    <th style={{ padding: '10px 8px' }}>REQUIRED</th>
                    <th style={{ padding: '10px 8px' }}>CURRENT</th>
                    <th style={{ padding: '10px 8px' }}>SOURCE</th>
                    <th style={{ padding: '10px 8px' }}>WEIGHT</th>
                  </tr>
                </thead>
                <tbody>
                  {[...analysis.missing_skills, ...analysis.partial_skills, ...analysis.matched_skills].map((item) => {
                    const sourceLabels = (
                      item.sources && item.sources.length > 0
                        ? item.sources
                        : item.source
                          ? item.source === 'both'
                            ? ['resume', 'profile']
                            : [item.source]
                          : []
                    ).map((s) =>
                      s === 'resume'
                        ? 'Resume'
                        : s === 'profile'
                          ? 'Profile'
                          : s === 'assessment'
                            ? 'Assessment'
                            : s
                    );
                    return (
                      <tr key={`${item.status}-${item.normalized_name}`} style={{ borderBottom: '1px solid #f0ede6' }}>
                        <td style={{ padding: '11px 8px' }}><strong>{item.skill_name}</strong></td>
                        <td style={{ padding: '11px 8px', color: '#64645c' }}>{item.category}</td>
                        <td style={{ padding: '11px 8px' }}>
                          <span className={`status-pill ${item.status === 'matched' ? 'progress' : item.status === 'partial' ? 'improve' : 'missing'}`}>
                            {item.status}
                          </span>
                        </td>
                        <td style={{ padding: '11px 8px' }}>{item.is_required ? 'Required' : 'Preferred'}</td>
                        <td style={{ padding: '11px 8px' }}>{item.required_level}</td>
                        <td style={{ padding: '11px 8px' }}>{item.current_level || '—'}</td>
                        <td style={{ padding: '11px 8px', color: '#64645c', fontSize: '12px' }}>
                          {sourceLabels.length > 0 ? sourceLabels.join(' + ') : '—'}
                        </td>
                        <td style={{ padding: '11px 8px' }}>{item.importance_weight}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
