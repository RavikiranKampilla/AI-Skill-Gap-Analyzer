import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, type SkillTrendResponse } from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel } from '../components/ApiState';

export default function SkillAnalyticsPage() {
  const [trends, setTrends] = useState<SkillTrendResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.getTrends();
        if (active) setTrends(res.data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load analytics.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingPanel text="Loading skill analytics..." />;

  const timelineData = (trends?.timeline || []).map((t, idx) => ({
    label: `#${idx + 1} ${t.job_role_name.slice(0, 10)}`,
    readiness: t.readiness_score,
    gap: t.skill_gap_score,
  }));
  const categoryData = Object.entries(trends?.category_readiness || {}).map(([cat, score]) => ({
    category: cat.length > 14 ? `${cat.slice(0, 14)}…` : cat,
    readiness: score,
  }));

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / ANALYTICS</div>
          <h1>Skill trend analytics</h1>
          <p>Track how your readiness scores and category strengths evolve across analyses.</p>
        </div>
      </div>

      {error && <ErrorNotice message={error} />}

      {!trends || trends.total_analyses === 0 ? (
        <EmptyPanel
          icon={<BarChart3 size={24} />}
          title="No trend data yet"
          description="Run at least one skill gap analysis to populate readiness timelines and category analytics."
          action={<Link to="/app/analysis" className="btn btn-amber">Run analysis</Link>}
        />
      ) : (
        <>
          <div className="stat-grid">
            <article className="stat-card">
              <div className="stat-head"><span>TOTAL ANALYSES</span></div>
              <strong>{trends.total_analyses}</strong>
              <small>Completed skill gap runs</small>
            </article>
            <article className="stat-card">
              <div className="stat-head"><span>AVERAGE READINESS</span></div>
              <strong>{trends.average_readiness_score ?? 0}%</strong>
              <small>Latest: {trends.latest_readiness_score ?? 0}%</small>
            </article>
            <article className="stat-card">
              <div className="stat-head"><span>READINESS DELTA</span></div>
              <strong>
                {trends.readiness_delta != null && trends.readiness_delta > 0 ? '+' : ''}
                {trends.readiness_delta ?? 0}%
              </strong>
              <small>Change from first to latest analysis</small>
            </article>
          </div>

          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">TIMELINE</div>
                  <h3>Readiness vs. gap score</h3>
                </div>
              </div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timelineData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8e4da" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="readiness" name="Readiness %" stroke="#d99a36" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="gap" name="Gap %" stroke="#252622" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">CATEGORIES</div>
                  <h3>Average readiness by category</h3>
                </div>
              </div>
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8e4da" />
                    <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="readiness" name="Avg Readiness %" fill="#252622" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">RECURRING GAPS</div>
                <h3>Top missing skills</h3>
              </div>
            </div>
            {trends.top_missing_skills.length === 0 ? (
              <p className="muted">No missing skills across your analyses.</p>
            ) : (
              <div className="gap-list">
                {trends.top_missing_skills.map((skill) => (
                  <div className="gap-item" key={skill.normalized_name}>
                    <div>
                      <b>{skill.skill_name}</b>
                      <small>{skill.category}</small>
                    </div>
                    <span className="status-pill missing">{skill.times_missing}x</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
