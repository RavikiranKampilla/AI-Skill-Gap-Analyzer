
import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  FileText,
  MoreHorizontal,
  Plus,
  Users,
  Activity,
  ShieldCheck,
  ClipboardList,
  Search,
  CalendarDays,
  ChartNoAxesCombined,
  History,
  UserPlus,
  TrendingUp,
  CircleCheck,
  Clock3,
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
import ProgressBar from '../components/ProgressBar';
import { recentAnalyses, skillGaps } from '../services/mockData';

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

export function UserDashboard() {
  return (
    <>
      <PageHeading
        eyebrow="YOUR WORKSPACE / OVERVIEW"
        title="Your career overview"
        description="See where you stand and what to learn next."
        action={
          <Link to="/app/analysis" className="btn btn-amber">
            <Plus size={17} /> New analysis
          </Link>
        }
      />

      <section className="hero-score">
        <div>
          <span className="eyebrow">LATEST ANALYSIS</span>
          <h2>Data Analyst</h2>
          <p>
            You meet 5 of 8 role requirements. Build your SQL and visualization
            skills to move closer.
          </p>
          <Link to="/app/analysis" className="score-link">
            View gap analysis <ArrowRight size={16} />
          </Link>
        </div>
        <div className="score-number">
          <strong>74<span>%</span></strong>
          <small>ROLE MATCH</small>
        </div>
      </section>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-head">
            <span>SKILLS MATCHED</span>
            <BriefcaseBusiness size={17} />
          </div>
          <strong>05</strong>
          <small>of 8 role requirements</small>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span>PRIORITY GAPS</span>
            <Activity size={17} />
          </div>
          <strong>03</strong>
          <small>SQL, Tableau, statistics</small>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span>LEARNING PROGRESS</span>
            <BookOpen size={17} />
          </div>
          <strong>25%</strong>
          <small>1 of 4 milestones complete</small>
          <ProgressBar value={25} />
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">KEEP MOVING</span>
              <h3>Continue your plan</h3>
            </div>
            <Link to="/app/learning" className="subtle-link">
              Open roadmap <ArrowUpRight size={15} />
            </Link>
          </div>

          <div className="task-row">
            <div className="task-icon">
              <BookOpen size={18} />
            </div>
            <div className="task-copy">
              <b>SQL joins practice</b>
              <small>Week 2 · 25 min</small>
            </div>
            <span className="status-pill progress">In progress</span>
          </div>

          <div className="task-row">
            <div className="task-icon">
              <ClipboardList size={18} />
            </div>
            <div className="task-copy">
              <b>Assess SQL fundamentals</b>
              <small>6-question skill check</small>
            </div>
            <span className="status-pill next">Next up</span>
          </div>

          <div className="panel-foot">
            <Link to="/app/learning">
              Open learning roadmap <ArrowRight size={15} />
            </Link>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR HISTORY</span>
              <h3>Recent analyses</h3>
            </div>
            <Link to="/app/history" className="subtle-link">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>

          {recentAnalyses.slice(0, 2).map((analysis, index) => (
            <div
              className="analysis-row"
              key={`${analysis.role}-${analysis.date}-${index}`}
            >
              <div>
                <b>{analysis.role}</b>
                <small>{analysis.date}</small>
              </div>
              <strong>{analysis.match}%</strong>
            </div>
          ))}
        </section>
      </div>

      <section className="panel gap-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">YOUR NEXT OPPORTUNITY</span>
            <h3>Skills to build</h3>
          </div>
          <Link to="/app/analysis" className="subtle-link">
            Full gap analysis <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="gap-list">
          {skillGaps.map((skill) => (
            <div className="gap-item" key={skill.name}>
              <div>
                <b>{skill.name}</b>
                <small>{skill.level} → {skill.target}</small>
              </div>
              <span className={`status-pill ${skill.type.toLowerCase()}`}>
                {skill.type}
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function AnalysisHistoryPage() {
  const [search, setSearch] = useState('');

  const filteredAnalyses = recentAnalyses.filter((analysis) =>
    analysis.role.toLowerCase().includes(search.trim().toLowerCase())
  );

  const averageMatch = recentAnalyses.length
    ? Math.round(
        recentAnalyses.reduce((total, analysis) => total + analysis.match, 0) /
          recentAnalyses.length
      )
    : 0;

  const highestMatch = recentAnalyses.length
    ? Math.max(...recentAnalyses.map((analysis) => analysis.match))
    : 0;

  return (
    <>
      <PageHeading
        eyebrow="YOUR WORKSPACE / HISTORY"
        title="Analysis history"
        description="Revisit previous analyses and compare your match over time."
        action={
          <Link to="/app/analysis" className="btn btn-amber">
            <Plus size={17} /> New analysis
          </Link>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-head">
            <span>TOTAL ANALYSES</span>
            <History size={18} />
          </div>
          <strong>{recentAnalyses.length.toString().padStart(2, '0')}</strong>
          <small>Available analysis records</small>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span>AVERAGE ROLE MATCH</span>
            <ChartNoAxesCombined size={18} />
          </div>
          <strong>{averageMatch}%</strong>
          <small>Across available analyses</small>
        </div>

        <div className="stat-card">
          <div className="stat-head">
            <span>HIGHEST ROLE MATCH</span>
            <TrendingUp size={18} />
          </div>
          <strong>{highestMatch}%</strong>
          <small>Your strongest assessment</small>
        </div>
      </div>

      <section className="panel history-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">YOUR RECORDS</span>
            <h3>Previous analyses</h3>
            <p>Search and review your previous career assessments.</p>
          </div>
          <span className="history-count">
            {filteredAnalyses.length} records
          </span>
        </div>

        <div className="history-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search by job role..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {filteredAnalyses.length > 0 ? (
          <div className="history-list">
            {filteredAnalyses.map((analysis, index) => (
              <div
                className="history-item"
                key={`${analysis.role}-${analysis.date}-${index}`}
              >
                <div className="history-role-icon">
                  <BriefcaseBusiness size={20} />
                </div>

                <div className="history-details">
                  <strong>{analysis.role}</strong>
                  <span>
                    <CalendarDays size={13} />
                    {analysis.date}
                  </span>
                </div>

                <div className="history-match">
                  <strong>{analysis.match}%</strong>
                  <span>Role match</span>
                </div>

                <div className="history-progress">
                  <div className="history-progress-track">
                    <span style={{ width: `${analysis.match}%` }} />
                  </div>
                </div>

                <Link
                  to="/app/analysis"
                  className="history-view"
                  aria-label={`Open ${analysis.role} analysis`}
                  title="Open role analysis"
                >
                  <ArrowUpRight size={19} />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="history-empty">
            <Search size={25} />
            <h3>No matching analyses</h3>
            <p>Try searching with a different job role.</p>
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => setSearch('')}
            >
              Clear search
            </button>
          </div>
        )}
      </section>
    </>
  );
}

export function AdminDashboard() {
  const [period, setPeriod] = useState('7 days');

  const stats = [
    {
      label: 'REGISTERED USERS',
      value: '248',
      note: 'Total platform members',
      icon: Users,
      trend: '+12 this month',
    },
    {
      label: 'PUBLISHED ROLES',
      value: '18',
      note: 'Across 4 career families',
      icon: BriefcaseBusiness,
      trend: '3 categories',
    },
    {
      label: 'TOTAL ANALYSES',
      value: '612',
      note: 'Career assessments completed',
      icon: Activity,
      trend: '+8.4% this month',
    },
  ];

  const weeklyData = [
    { day: 'Mon', count: 42 },
    { day: 'Tue', count: 56 },
    { day: 'Wed', count: 49 },
    { day: 'Thu', count: 72 },
    { day: 'Fri', count: 61 },
    { day: 'Sat', count: 35 },
    { day: 'Sun', count: 48 },
  ];

  const monthlyData = [
    { day: 'Week 1', count: 165 },
    { day: 'Week 2', count: 192 },
    { day: 'Week 3', count: 148 },
    { day: 'Week 4', count: 207 },
  ];

  const chartData = period === '7 days' ? weeklyData : monthlyData;

  const activities = [
    {
      title: 'New role published: Data Analyst',
      detail: 'Role catalog',
      time: '12 minutes ago',
      status: 'Published',
      type: 'progress',
      icon: BriefcaseBusiness,
    },
    {
      title: 'New member registered',
      detail: 'User access',
      time: '38 minutes ago',
      status: 'New user',
      type: 'next',
      icon: UserPlus,
    },
    {
      title: 'Career analysis completed',
      detail: 'Analysis activity',
      time: '1 hour ago',
      status: 'Completed',
      type: 'progress',
      icon: CircleCheck,
    },
    {
      title: 'New learning activity added',
      detail: 'Learning resources',
      time: '3 hours ago',
      status: 'Updated',
      type: 'next',
      icon: BookOpen,
    },
  ];

  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRATION / OVERVIEW"
        title="Admin dashboard"
        description="Monitor platform performance, manage users, and oversee career assessments."
      />

      <div className="stat-grid admin-stats">
        {stats.map((stat) => (
          <div className="stat-card" key={stat.label}>
            <div className="stat-head">
              <span>{stat.label}</span>
              <stat.icon size={19} />
            </div>
            <strong>{stat.value}</strong>
            <small>{stat.note}</small>
            <div className="admin-stat-trend">
              <TrendingUp size={13} />
              {stat.trend}
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid admin-grid">
        <section className="panel admin-chart-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">PLATFORM ACTIVITY</span>
              <h3>Career analyses</h3>
              <p>Overview of completed assessments.</p>
            </div>

            <select
              className="admin-period-select"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              aria-label="Chart time period"
            >
              <option value="7 days">Last 7 days</option>
              <option value="30 days">Last 30 days</option>
            </select>
          </div>

          <div className="chart-wrap admin-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#e9e5dc"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#85847e', fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#85847e', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: '#f5f0e7' }}
                  contentStyle={{
                    border: '1px solid #e9e5dc',
                    borderRadius: '9px',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Analyses"
                  fill="#d99a36"
                  radius={[5, 5, 0, 0]}
                  barSize={period === '7 days' ? 27 : 42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel admin-management-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">QUICK MANAGEMENT</span>
              <h3>Workspace controls</h3>
              <p>Manage the main platform resources.</p>
            </div>
          </div>

          <Link className="admin-action" to="/admin/roles">
            <div className="task-icon">
              <BriefcaseBusiness size={18} />
            </div>
            <div>
              <b>Role catalog</b>
              <small>Manage role definitions and skills</small>
            </div>
            <ArrowRight size={16} />
          </Link>

          <Link className="admin-action" to="/admin/users">
            <div className="task-icon">
              <ShieldCheck size={18} />
            </div>
            <div>
              <b>User access</b>
              <small>Review members and permissions</small>
            </div>
            <ArrowRight size={16} />
          </Link>

          <Link className="admin-action" to="/admin/activity">
            <div className="task-icon">
              <FileText size={18} />
            </div>
            <div>
              <b>Analysis activity</b>
              <small>Review platform assessment records</small>
            </div>
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>

      <section className="panel admin-activity-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">PLATFORM MONITORING</span>
            <h3>Recent activity</h3>
            <p>Latest updates across your workspace.</p>
          </div>
          <Link to="/admin/activity" className="subtle-link">
            View activity <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="admin-activity-list">
          {activities.map((item) => (
            <div className="admin-activity-item" key={item.title}>
              <div className="admin-activity-icon">
                <item.icon size={18} />
              </div>

              <div className="admin-activity-copy">
                <strong>{item.title}</strong>
                <span>{item.detail}</span>
              </div>

              <div className="admin-activity-time">
                <Clock3 size={13} />
                {item.time}
              </div>

              <span className={`status-pill ${item.type}`}>
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="admin-overview-footer">
        <div>
          <div className="admin-overview-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <strong>Platform administration</strong>
            <p>Review platform resources and maintain a reliable workspace.</p>
          </div>
        </div>
        <Link to="/admin/users" className="btn btn-dark">
          Manage users <ArrowRight size={16} />
        </Link>
      </section>
    </>
  );
}

export function ModulePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <>
      <PageHeading
        eyebrow="WORKSPACE / IN DEVELOPMENT"
        title={title}
        description={description}
      />

      <section className="panel placeholder-panel">
        <div className="placeholder-icon">
          <BriefcaseBusiness size={24} />
        </div>
        <h3>{title} workspace</h3>
        <p>
          This screen is included in the frontend structure. We’ll build out
          its complete interactions and connect the backend endpoint in the
          next implementation stage.
        </p>
        <Link className="btn btn-dark" to="/app">
          Back to overview <ArrowRight size={16} />
        </Link>
      </section>
    </>
  );
}
