import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  Download,
  Eye,
  FileSearch,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, type HistoryEntry, type SkillGapAnalysis } from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel, SuccessNotice } from '../components/ApiState';

type SortOption = 'newest' | 'highest' | 'lowest';

export default function HistoryPage() {
  const [records, setRecords] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedAnalysis, setSelectedAnalysis] = useState<SkillGapAnalysis | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.getHistory(1, 50);
        if (active) setRecords(res.data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load analysis history.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = records.filter((item) => item.job_role_name.toLowerCase().includes(query));
    return [...list].sort((a, b) => {
      if (sortBy === 'highest') return b.readiness_score - a.readiness_score;
      if (sortBy === 'lowest') return a.readiness_score - b.readiness_score;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [records, search, sortBy]);

  async function handleInspect(analysisId: string) {
    setDetailLoading(true);
    setError('');
    try {
      const res = await api.getAnalysis(analysisId);
      setSelectedAnalysis(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analysis details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleDelete(historyId: string) {
    setError('');
    setSuccess('');
    try {
      await api.deleteHistory(historyId);
      setRecords((prev) => prev.filter((item) => item.id !== historyId));
      setSuccess('Analysis history entry deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete history entry.');
    }
  }

  const total = records.length;
  const average = total > 0 ? Math.round(records.reduce((s, r) => s + r.readiness_score, 0) / total) : 0;
  const highest = total > 0 ? Math.round(Math.max(...records.map((r) => r.readiness_score))) : 0;

  return (
    <div className="history-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / HISTORY</div>
          <h1>Analysis history</h1>
          <p>Review your saved role assessments, download PDF reports, or remove old entries.</p>
        </div>
        <Link to="/app/analysis" className="btn btn-amber">
          New analysis <ArrowRight size={17} />
        </Link>
      </div>

      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={success} />}

      <section className="history-stats">
        <article className="history-stat-card">
          <div className="history-stat-top">
            <span>TOTAL ANALYSES</span>
            <FileSearch size={19} />
          </div>
          <strong>{String(total).padStart(2, '0')}</strong>
          <small>Saved role assessments</small>
        </article>
        <article className="history-stat-card">
          <div className="history-stat-top">
            <span>AVERAGE READINESS</span>
            <ChartNoAxesCombined size={19} />
          </div>
          <strong>{average}%</strong>
          <small>Across your recorded analyses</small>
        </article>
        <article className="history-stat-card">
          <div className="history-stat-top">
            <span>HIGHEST READINESS</span>
            <TrendingUp size={19} />
          </div>
          <strong>{highest}%</strong>
          <small>Your strongest role match</small>
        </article>
      </section>

      {loading ? (
        <LoadingPanel text="Loading analysis history..." />
      ) : records.length === 0 ? (
        <EmptyPanel
          icon={<FileSearch size={24} />}
          title="No analyses recorded yet"
          description="Run a skill gap analysis against a job role or custom job description to start building your history."
          action={<Link to="/app/analysis" className="btn btn-amber">Run first analysis</Link>}
        />
      ) : (
        <section className="panel history-records-panel">
          <div className="history-panel-heading">
            <div>
              <span className="eyebrow">YOUR RECORDS</span>
              <h3>Previous analyses</h3>
            </div>
            <span className="history-record-count">
              {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
            </span>
          </div>

          <div className="history-toolbar">
            <label className="history-search">
              <Search size={17} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by target role..."
              />
            </label>
            <select
              className="history-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="newest">Newest first</option>
              <option value="highest">Highest readiness</option>
              <option value="lowest">Lowest readiness</option>
            </select>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left', color: '#8b887e', fontSize: '11px' }}>
                  <th style={{ padding: '10px 8px' }}>TARGET ROLE</th>
                  <th style={{ padding: '10px 8px' }}>SOURCE</th>
                  <th style={{ padding: '10px 8px' }}>READINESS</th>
                  <th style={{ padding: '10px 8px' }}>MATCHED / PARTIAL / MISSING</th>
                  <th style={{ padding: '10px 8px' }}>DATE</th>
                  <th style={{ padding: '10px 8px' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #f0ede6' }}>
                    <td style={{ padding: '12px 8px' }}><strong>{item.job_role_name}</strong></td>
                    <td style={{ padding: '12px 8px', color: '#77776f' }}>
                      {item.target_source === 'job_role' ? 'Catalog role' : 'Custom JD'}
                    </td>
                    <td style={{ padding: '12px 8px' }}>
                      <span className={`status-pill ${item.readiness_score >= 70 ? 'progress' : item.readiness_score >= 40 ? 'improve' : 'missing'}`}>
                        {item.readiness_score}%
                      </span>
                    </td>
                    <td style={{ padding: '12px 8px' }}>
                      {item.matched_count} / {item.partial_count} / {item.missing_count}
                    </td>
                    <td style={{ padding: '12px 8px', color: '#77776f' }}>
                      <CalendarDays size={13} style={{ marginRight: '5px', verticalAlign: 'middle' }} />
                      {new Date(item.created_at).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '12px 8px', display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        disabled={detailLoading}
                        onClick={() => void handleInspect(item.analysis_id)}
                        aria-label="Inspect analysis"
                      >
                        <Eye size={13} /> View
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void api.downloadAnalysisPdf(item.analysis_id).catch((e) => setError(e.message))}
                        aria-label="Download PDF report"
                      >
                        <Download size={13} /> PDF
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void handleDelete(item.id)}
                        aria-label="Delete history entry"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedAnalysis && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Analysis details"
          onClick={() => setSelectedAnalysis(null)}
        >
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="panel-heading" style={{ marginBottom: '12px' }}>
              <div>
                <div className="eyebrow">SAVED ANALYSIS</div>
                <h3>{selectedAnalysis.job_role_name}</h3>
                <small className="muted">
                  Readiness {selectedAnalysis.readiness_score}% · Gap {selectedAnalysis.skill_gap_score}% ·{' '}
                  {new Date(selectedAnalysis.created_at).toLocaleString()}
                </small>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedAnalysis(null)}
                aria-label="Close analysis details"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <span className="status-pill progress">{selectedAnalysis.matched_count} matched</span>
              <span className="status-pill improve">{selectedAnalysis.partial_count} partial</span>
              <span className="status-pill missing">{selectedAnalysis.missing_count} missing</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
              <div>
                <div className="eyebrow" style={{ marginBottom: '6px' }}>MISSING SKILLS</div>
                {selectedAnalysis.missing_skills.length === 0 ? (
                  <p className="muted">None</p>
                ) : (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {selectedAnalysis.missing_skills.map((s) => (
                      <span key={s.normalized_name} className="status-pill missing">{s.skill_name}</span>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <div className="eyebrow" style={{ marginBottom: '6px' }}>PARTIAL SKILLS</div>
                {selectedAnalysis.partial_skills.length === 0 ? (
                  <p className="muted">None</p>
                ) : (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {selectedAnalysis.partial_skills.map((s) => (
                      <span key={s.normalized_name} className="status-pill improve">
                        {s.skill_name} ({s.current_level || '—'} → {s.required_level})
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <div className="eyebrow" style={{ marginBottom: '6px' }}>MATCHED SKILLS</div>
                {selectedAnalysis.matched_skills.length === 0 ? (
                  <p className="muted">None</p>
                ) : (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {selectedAnalysis.matched_skills.map((s) => (
                      <span key={s.normalized_name} className="status-pill progress">{s.skill_name}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
