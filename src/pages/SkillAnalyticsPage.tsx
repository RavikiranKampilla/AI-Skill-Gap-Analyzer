import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Brain,
  CalendarDays,
  Code2,
  Database,
  Download,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const trendData = [
  { month: 'Jul', overall: 38, technical: 42, practical: 30 },
  { month: 'Aug', overall: 43, technical: 47, practical: 35 },
  { month: 'Sep', overall: 47, technical: 52, practical: 38 },
  { month: 'Oct', overall: 52, technical: 57, practical: 44 },
  { month: 'Nov', overall: 58, technical: 63, practical: 49 },
  { month: 'Dec', overall: 64, technical: 69, practical: 55 },
];

const skillComparison = [
  { skill: 'Java', current: 85, target: 90 },
  { skill: 'React', current: 68, target: 85 },
  { skill: 'SQL', current: 72, target: 85 },
  { skill: 'Spring Boot', current: 35, target: 80 },
  { skill: 'Docker', current: 30, target: 70 },
  { skill: 'REST API', current: 65, target: 80 },
];

const categoryData = [
  { name: 'Programming', value: 82 },
  { name: 'Frontend', value: 68 },
  { name: 'Database', value: 72 },
  { name: 'Backend', value: 35 },
  { name: 'DevOps', value: 30 },
];

const categoryColors = [
  '#d99a36',
  '#8caa91',
  '#7d9bb5',
  '#c17d63',
  '#a58bb7',
];

const activityData = [
  {
    title: 'Java Fundamentals',
    category: 'Skill assessment',
    date: 'Dec 24',
    score: '85%',
    status: 'Completed',
  },
  {
    title: 'React Development',
    category: 'Skill assessment',
    date: 'Dec 20',
    score: '68%',
    status: 'Completed',
  },
  {
    title: 'SQL Essentials',
    category: 'Skill assessment',
    date: 'Dec 16',
    score: '72%',
    status: 'Completed',
  },
  {
    title: 'Full Stack Developer',
    category: 'Role analysis',
    date: 'Dec 12',
    score: '64%',
    status: 'Analysed',
  },
];

const tooltipStyle = {
  border: '1px solid #e6dfd4',
  borderRadius: '8px',
  fontSize: '11px',
  background: '#fffdf9',
};

export default function SkillAnalyticsPage() {
  const handleExport = () => {
    window.print();
  };

  return (
    <div className="skill-analytics-page">
      <div className="analytics-page-header">
        <div>
          <div className="analytics-eyebrow">
            <Activity size={15} />
            PERFORMANCE INSIGHTS
          </div>
          <h1>Skill analytics</h1>
          <p>
            Understand your learning progress, track proficiency changes and
            identify areas that need more attention.
          </p>
        </div>

        <button className="analytics-export-btn" onClick={handleExport}>
          <Download size={16} />
          Export report
        </button>
      </div>

      <div className="analytics-sample-note">
        <CalendarDays size={16} />
        <span>
          Sample analytics · Illustrative progress data for the last six months
        </span>
      </div>

      <section className="analytics-metric-grid">
        <div className="analytics-metric-card">
          <div className="analytics-metric-top">
            <span>Overall proficiency</span>
            <div className="analytics-metric-icon amber">
              <Target size={18} />
            </div>
          </div>
          <strong>64%</strong>
          <div className="analytics-metric-change positive">
            <ArrowUpRight size={14} />
            26% improvement
          </div>
          <div className="analytics-metric-track">
            <span style={{ width: '64%' }} />
          </div>
        </div>

        <div className="analytics-metric-card">
          <div className="analytics-metric-top">
            <span>Skills assessed</span>
            <div className="analytics-metric-icon blue">
              <Brain size={18} />
            </div>
          </div>
          <strong>12</strong>
          <div className="analytics-metric-caption">
            Across 5 skill categories
          </div>
          <div className="analytics-metric-track">
            <span style={{ width: '75%' }} />
          </div>
        </div>

        <div className="analytics-metric-card">
          <div className="analytics-metric-top">
            <span>Strong skills</span>
            <div className="analytics-metric-icon green">
              <TrendingUp size={18} />
            </div>
          </div>
          <strong>4</strong>
          <div className="analytics-metric-caption">
            Meeting current role expectations
          </div>
          <div className="analytics-metric-track">
            <span style={{ width: '40%' }} />
          </div>
        </div>

        <div className="analytics-metric-card">
          <div className="analytics-metric-top">
            <span>Skills to improve</span>
            <div className="analytics-metric-icon rose">
              <Code2 size={18} />
            </div>
          </div>
          <strong>6</strong>
          <div className="analytics-metric-caption">
            Prioritise based on role requirements
          </div>
          <div className="analytics-metric-track">
            <span style={{ width: '60%' }} />
          </div>
        </div>
      </section>

      <section className="analytics-chart-card analytics-main-chart">
        <div className="analytics-card-heading">
          <div>
            <span className="analytics-section-label">GROWTH OVER TIME</span>
            <h2>Skill development trend</h2>
            <p>Illustrative proficiency progression from July to December.</p>
          </div>
          <div className="analytics-chart-badge">
            <TrendingUp size={15} />
            Improving
          </div>
        </div>

        <div className="analytics-chart-area">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={trendData}
              margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
            >
              <defs>
                <linearGradient id="overallFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#d99a36" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#d99a36" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="#eee8df"
                strokeDasharray="3 4"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#898176', fontSize: 11 }}
                dy={8}
              />
              <YAxis
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#898176', fontSize: 10 }}
                tickFormatter={(value) => `${value}%`}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value) => [`${value}%`, '']}
              />
              <Area
                type="monotone"
                dataKey="overall"
                name="Overall"
                stroke="#d99a36"
                strokeWidth={3}
                fill="url(#overallFill)"
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="technical"
                name="Technical"
                stroke="#7897b2"
                strokeWidth={2}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Line
                type="monotone"
                dataKey="practical"
                name="Practical"
                stroke="#87a58b"
                strokeWidth={2}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
              <Legend
                wrapperStyle={{ fontSize: '11px', paddingTop: '14px' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="analytics-chart-grid">
        <section className="analytics-chart-card">
          <div className="analytics-card-heading">
            <div>
              <span className="analytics-section-label">PROFICIENCY LEVELS</span>
              <h2>Current vs target</h2>
              <p>Compare assessed skills with target levels.</p>
            </div>
          </div>

          <div className="analytics-comparison-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={skillComparison}
                layout="vertical"
                margin={{ top: 4, right: 8, left: 5, bottom: 4 }}
                barGap={3}
              >
                <CartesianGrid
                  stroke="#eee8df"
                  strokeDasharray="3 4"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#898176', fontSize: 9 }}
                />
                <YAxis
                  type="category"
                  dataKey="skill"
                  width={78}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#625e56', fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value}%`, '']}
                />
                <Legend
                  wrapperStyle={{ fontSize: '10px', paddingTop: '12px' }}
                />
                <Bar
                  dataKey="current"
                  name="Current"
                  fill="#d99a36"
                  radius={[0, 4, 4, 0]}
                  barSize={8}
                />
                <Bar
                  dataKey="target"
                  name="Target"
                  fill="#d8d1c6"
                  radius={[0, 4, 4, 0]}
                  barSize={8}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="analytics-chart-card">
          <div className="analytics-card-heading">
            <div>
              <span className="analytics-section-label">SKILL BREAKDOWN</span>
              <h2>Category distribution</h2>
              <p>Illustrative proficiency across skill categories.</p>
            </div>
          </div>

          <div className="analytics-donut-chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="46%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  stroke="none"
                >
                  {categoryData.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={categoryColors[index % categoryColors.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [`${value}%`, 'Proficiency']}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  wrapperStyle={{ fontSize: '10px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="analytics-activity-section">
        <div className="analytics-card-heading">
          <div>
            <span className="analytics-section-label">RECENT ACTIVITY</span>
            <h2>Assessment history</h2>
            <p>Recent sample assessments and role analysis activity.</p>
          </div>
          <div className="analytics-activity-icon">
            <Database size={19} />
          </div>
        </div>

        <div className="analytics-activity-table-wrap">
          <table className="analytics-activity-table">
            <thead>
              <tr>
                <th>Activity</th>
                <th>Category</th>
                <th>Date</th>
                <th>Result</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {activityData.map((item) => (
                <tr key={item.title}>
                  <td>
                    <strong>{item.title}</strong>
                  </td>
                  <td>{item.category}</td>
                  <td>{item.date}</td>
                  <td>
                    <strong className="analytics-result">{item.score}</strong>
                  </td>
                  <td>
                    <span className="analytics-activity-status">
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="analytics-insight-panel">
        <div className="analytics-insight-icon">
          <BarChart3 size={21} />
        </div>
        <div>
          <span>PROGRESS INSIGHT</span>
          <h3>Your strongest growth is in technical fundamentals.</h3>
          <p>
            The sample trend indicates steady improvement over the displayed
            period. Continue strengthening backend development and DevOps
            skills to address the larger gaps in the selected role.
          </p>
        </div>
        <ArrowDownRight size={21} className="analytics-insight-arrow" />
      </section>
    </div>
  );
}