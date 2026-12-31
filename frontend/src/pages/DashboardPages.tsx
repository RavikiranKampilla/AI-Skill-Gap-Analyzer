import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Target,
  Users,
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
import { useAuth } from '../context/AuthContext';
import {
  api,
  type AdminActivityItem,
  type AdminOverview,
  type HistoryEntry,
  type LearningRoadmap,
  type ProgressSummary,
  type ResumeSummary,
  type SkillTrendResponse,
} from '../services/api';
import { EmptyPanel, ErrorNotice, LoadingPanel } from '../components/ApiState';
import ProgressBar from '../components/ProgressBar';

export function UserDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [trends, setTrends] = useState<SkillTrendResponse | null>(null);
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [progress, setProgress] = useState<ProgressSummary | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [trendsRes, resumesRes, progressRes, historyRes, roadmapsRes] = await Promise.all([
          api.getTrends(),
          api.listResumes(1, 10),
          api.getProgress(),
          api.getHistory(1, 5),
          api.listRoadmaps(),
        ]);
        if (!active) return;
        setTrends(trendsRes.data);
        setResumes(resumesRes.data);
        setProgress(progressRes.data);
        setHistory(historyRes.data);
        setRoadmaps(roadmapsRes.data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingPanel text="Loading your workspace overview..." />;

  const latestScore = trends?.latest_readiness_score ?? 0;
  const hasAnalysis = (trends?.total_analyses ?? 0) > 0;
  const latestRole = history[0]?.job_role_name || 'your target role';
  const nextMilestones = roadmaps[0]?.milestones.slice(0, 3) || [];

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / OVERVIEW</div>
          <h1>Welcome back, {user?.name || 'Learner'}</h1>
          <p>Your live skill readiness, analyses, resumes, and learning milestones.</p>
        </div>
        <Link to="/app/analysis" className="btn btn-amber">
          New analysis <ArrowRight size={16} />
        </Link>
      </div>

      {error && <ErrorNotice message={error} />}

      <section className="hero-score">
        <div>
          <div className="eyebrow">CURRENT READINESS</div>
          <h2>
            {hasAnalysis
              ? `${latestScore}% ready for ${latestRole}`
              : 'Ready to map your skill gap?'}
          </h2>
          <p>
            {hasAnalysis
              ? `Across ${trends?.total_analyses} completed ${trends?.total_analyses === 1 ? 'analysis' : 'analyses'}, your average readiness is ${trends?.average_readiness_score ?? 0}%.`
              : 'Upload a PDF or DOCX resume and compare it against a job role or custom job description.'}
          </p>
          <Link to={hasAnalysis ? '/app/learning' : '/app/resume'} className="score-link">
            {hasAnalysis ? 'Open learning roadmap' : 'Upload your resume'} <ArrowRight size={14} />
          </Link>
        </div>
        <div className="score-number">
          <strong>
            {hasAnalysis ? Math.round(latestScore) : '—'}
            {hasAnalysis && <span>%</span>}
          </strong>
          <small>READINESS</small>
        </div>
      </section>

      <div className="stat-grid">
        <article className="stat-card">
          <div className="stat-head">
            <span>UPLOADED RESUMES</span>
            <FileText size={16} />
          </div>
          <strong>{resumes.length}</strong>
          <small>{resumes[0]?.original_filename || 'No resume uploaded yet'}</small>
        </article>

        <article className="stat-card">
          <div className="stat-head">
            <span>ANALYSES COMPLETED</span>
            <ChartNoAxesCombined size={16} />
          </div>
          <strong>{trends?.total_analyses ?? 0}</strong>
          <small>
            {trends?.readiness_delta != null && trends.total_analyses >= 2
              ? `${trends.readiness_delta >= 0 ? '+' : ''}${trends.readiness_delta}% trend change`
              : 'Weighted deterministic scoring'}
          </small>
        </article>

        <article className="stat-card">
          <div className="stat-head">
            <span>SKILLS TRACKED</span>
            <CheckCircle2 size={16} />
          </div>
          <strong>
            {progress ? `${progress.completed}/${progress.total_skills}` : '0/0'}
          </strong>
          <small>{progress?.average_completion_percentage ?? 0}% average completion</small>
          <ProgressBar value={progress?.average_completion_percentage ?? 0} />
        </article>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">LEARNING PATH</div>
              <h3>Upcoming roadmap milestones</h3>
            </div>
            <Link to="/app/learning" className="subtle-link">
              View all <ArrowUpRight size={13} />
            </Link>
          </div>
          {nextMilestones.length === 0 ? (
            <p className="muted" style={{ padding: '16px 0' }}>
              No roadmap created yet. Run a skill gap analysis and generate a personalized roadmap in Learning.
            </p>
          ) : (
            nextMilestones.map((m) => (
              <div className="task-row" key={m.week}>
                <div className="task-icon">
                  <BookOpen size={15} />
                </div>
                <div className="task-copy">
                  <b>{m.title}</b>
                  <small>{m.focus_skills.join(', ')}</small>
                </div>
                <span className={`status-pill ${m.completed ? 'progress' : 'next'}`}>
                  {m.completed ? 'Done' : `Week ${m.week}`}
                </span>
              </div>
            ))
          )}
          <div className="panel-foot">
            <Link to="/app/learning">
              Manage roadmaps &amp; courses <ArrowRight size={13} />
            </Link>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">HISTORY</div>
              <h3>Recent analyses</h3>
            </div>
            <Link to="/app/history" className="subtle-link">
              View all <ArrowUpRight size={13} />
            </Link>
          </div>
          {history.length === 0 ? (
            <p className="muted" style={{ padding: '16px 0' }}>
              No analyses recorded yet. Start by comparing your skills against a target role.
            </p>
          ) : (
            history.map((item) => (
              <div className="analysis-row" key={item.id}>
                <div>
                  <b>{item.job_role_name}</b>
                  <small>
                    {new Date(item.created_at).toLocaleDateString()} · {item.missing_count} missing skills
                  </small>
                </div>
                <strong>{item.readiness_score}%</strong>
              </div>
            ))
          )}
          <div className="panel-foot">
            <Link to="/app/report">
              Download PDF reports <ArrowRight size={13} />
            </Link>
          </div>
        </section>
      </div>

      <section className="panel gap-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">PRIORITY GAPS</div>
            <h3>Most frequently missing skills</h3>
          </div>
          <Link to="/app/analytics" className="subtle-link">
            Skill analytics <ArrowUpRight size={13} />
          </Link>
        </div>
        {!trends || trends.top_missing_skills.length === 0 ? (
          <p className="muted">Complete a skill gap analysis to surface your highest-priority missing skills.</p>
        ) : (
          <div className="gap-list">
            {trends.top_missing_skills.slice(0, 6).map((skill) => (
              <div className="gap-item" key={skill.normalized_name}>
                <div>
                  <b>{skill.skill_name}</b>
                  <small>{skill.category}</small>
                </div>
                <span className="status-pill missing">{skill.times_missing}x gap</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [activity, setActivity] = useState<AdminActivityItem[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [ovRes, actRes] = await Promise.all([
          api.getAdminOverview(),
          api.listAdminActivity(),
        ]);
        if (!active) return;
        setOverview(ovRes.data);
        setActivity(actRes.data.slice(0, 6));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingPanel text="Loading admin overview..." />;

  const chartData = (overview?.popular_roles || []).map((r) => ({
    name: r.job_role_name.length > 14 ? `${r.job_role_name.slice(0, 14)}…` : r.job_role_name,
    analyses: r.count,
  }));

  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION / OVERVIEW</div>
          <h1>Platform overview</h1>
          <p>Live platform usage, catalog counts, and skill gap demand across all users.</p>
        </div>
        <Link to="/admin/roles" className="btn btn-amber">
          Manage roles <ArrowRight size={16} />
        </Link>
      </div>

      {error && <ErrorNotice message={error} />}

      {!overview ? (
        <EmptyPanel
          icon={<ShieldCheck size={22} />}
          title="No overview data"
          description="Admin overview metrics could not be retrieved right now."
        />
      ) : (
        <>
          <div className="stat-grid admin-stats">
            <article className="stat-card">
              <div className="stat-head">
                <span>TOTAL USERS</span>
                <Users size={16} />
              </div>
              <strong>{overview.total_users}</strong>
              <small>{overview.active_users} active · {overview.admin_count} admins</small>
            </article>
            <article className="stat-card">
              <div className="stat-head">
                <span>USER ACTIVITY</span>
                <Activity size={16} />
              </div>
              <strong>{overview.total_analyses}</strong>
              <small>{overview.total_resumes} resumes · Avg readiness {overview.average_readiness_score}%</small>
            </article>
            <article className="stat-card">
              <div className="stat-head">
                <span>JOB ROLES</span>
                <BriefcaseBusiness size={16} />
              </div>
              <strong>{overview.catalog.job_roles}</strong>
              <small>Active target role profiles</small>
            </article>
            <article className="stat-card">
              <div className="stat-head">
                <span>SKILLS &amp; CATEGORIES</span>
                <Target size={16} />
              </div>
              <strong>{overview.catalog.skills}</strong>
              <small>
                {overview.catalog.skill_categories != null
                  ? `${overview.catalog.skill_categories} categories`
                  : 'Normalized skill catalog'}
              </small>
            </article>
            <article className="stat-card">
              <div className="stat-head">
                <span>COURSES</span>
                <BookOpen size={16} />
              </div>
              <strong>{overview.catalog.courses}</strong>
              <small>Mapped learning resources</small>
            </article>
            <article className="stat-card">
              <div className="stat-head">
                <span>ASSESSMENTS</span>
                <CheckCircle2 size={16} />
              </div>
              <strong>{overview.catalog.assessments}</strong>
              <small>Available skill test suites</small>
            </article>
          </div>

          <div className="dashboard-grid admin-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">ROLE DEMAND</div>
                  <h3>Most analyzed job roles</h3>
                </div>
              </div>
              {chartData.length === 0 ? (
                <p className="muted">No role analyses have been recorded yet.</p>
              ) : (
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e8e4da" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="analyses" fill="#d99a36" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">QUICK ACTIONS</div>
                  <h3>Administration</h3>
                </div>
              </div>
              <Link to="/admin/users" className="admin-action">
                <div className="task-icon"><Users size={15} /></div>
                <div><b>User management</b><small>Inspect profiles, roles, and account status</small></div>
                <ArrowUpRight size={15} />
              </Link>
              <Link to="/admin/roles" className="admin-action">
                <div className="task-icon"><BriefcaseBusiness size={15} /></div>
                <div><b>Job roles</b><small>Manage roles, skill weights, and proficiency levels</small></div>
                <ArrowUpRight size={15} />
              </Link>
              <Link to="/admin/skills" className="admin-action">
                <div className="task-icon"><Target size={15} /></div>
                <div><b>Skills &amp; categories</b><small>Maintain normalized skills and aliases</small></div>
                <ArrowUpRight size={15} />
              </Link>
              <Link to="/admin/courses" className="admin-action">
                <div className="task-icon"><BookOpen size={15} /></div>
                <div><b>Courses</b><small>Manage course catalog and skill tags</small></div>
                <ArrowUpRight size={15} />
              </Link>
              <Link to="/admin/assessments" className="admin-action">
                <div className="task-icon"><CheckCircle2 size={15} /></div>
                <div><b>Assessments</b><small>Create and edit skill tests and questions</small></div>
                <ArrowUpRight size={15} />
              </Link>
              <Link to="/admin/activity" className="admin-action">
                <div className="task-icon"><Activity size={15} /></div>
                <div><b>Activity &amp; logs</b><small>Filter analyses and audit trail events</small></div>
                <ArrowUpRight size={15} />
              </Link>
            </section>
          </div>

          <div className="dashboard-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">RECENT ACTIVITY</div>
                  <h3>Latest analyses</h3>
                </div>
                <Link to="/admin/activity" className="subtle-link">
                  View all <ArrowUpRight size={13} />
                </Link>
              </div>
              {activity.length === 0 ? (
                <p className="muted">No user analyses yet.</p>
              ) : (
                activity.map((item, idx) => (
                  <div className="activity-row" key={item.id}>
                    <span className={`activity-dot ${idx % 2 === 1 ? 'mauve' : ''}`} />
                    <div>
                      <b>{item.job_role_name}</b>
                      <small>{new Date(item.created_at).toLocaleString()} · {item.missing_count} missing</small>
                    </div>
                    <span className="status-pill progress">{item.readiness_score}%</span>
                  </div>
                ))
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">SKILL DEMAND</div>
                  <h3>Top missing skills platform-wide</h3>
                </div>
              </div>
              {overview.top_missing_skills.length === 0 ? (
                <p className="muted">No skill gap trends recorded yet.</p>
              ) : (
                overview.top_missing_skills.slice(0, 6).map((item) => (
                  <div className="activity-row" key={item.skill_name}>
                    <span className="activity-dot" />
                    <div><b>{item.skill_name}</b></div>
                    <span className="status-pill missing">{item.count} users</span>
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
