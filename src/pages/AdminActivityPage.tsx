
import { useMemo, useState } from 'react';
import {
  Activity,
  Search,
  FileText,
  Users,
  ChartNoAxesCombined,
  Clock3,
  MoreHorizontal,
  Eye,
  Download,
  X,
  CheckCircle2,
  AlertCircle,
  Filter,
  ArrowUpRight,
  CalendarDays,
} from 'lucide-react';

type Analysis = {
  id: number;
  member: string;
  email: string;
  initials: string;
  role: string;
  score: number;
  date: string;
  time: string;
  status: 'Completed' | 'Processing' | 'Failed';
  skillsMatched: number;
  skillGaps: number;
};

const initialAnalyses: Analysis[] = [
  {
    id: 1008,
    member: 'Maya Patel',
    email: 'maya.patel@example.com',
    initials: 'MP',
    role: 'Data Analyst',
    score: 82,
    date: 'Dec 29, 2026',
    time: '10:42 AM',
    status: 'Completed',
    skillsMatched: 8,
    skillGaps: 3,
  },
  {
    id: 1007,
    member: 'Arjun Sharma',
    email: 'arjun.sharma@example.com',
    initials: 'AS',
    role: 'Frontend Developer',
    score: 76,
    date: 'Dec 29, 2026',
    time: '09:18 AM',
    status: 'Completed',
    skillsMatched: 7,
    skillGaps: 4,
  },
  {
    id: 1006,
    member: 'Priya Reddy',
    email: 'priya.reddy@example.com',
    initials: 'PR',
    role: 'Backend Developer',
    score: 91,
    date: 'Dec 28, 2026',
    time: '04:35 PM',
    status: 'Completed',
    skillsMatched: 10,
    skillGaps: 2,
  },
  {
    id: 1005,
    member: 'Rahul Verma',
    email: 'rahul.verma@example.com',
    initials: 'RV',
    role: 'DevOps Engineer',
    score: 0,
    date: 'Dec 28, 2026',
    time: '02:12 PM',
    status: 'Failed',
    skillsMatched: 0,
    skillGaps: 0,
  },
  {
    id: 1004,
    member: 'Ananya Iyer',
    email: 'ananya.iyer@example.com',
    initials: 'AI',
    role: 'Data Analyst',
    score: 68,
    date: 'Dec 27, 2026',
    time: '11:06 AM',
    status: 'Completed',
    skillsMatched: 6,
    skillGaps: 5,
  },
  {
    id: 1003,
    member: 'Karan Mehta',
    email: 'karan.mehta@example.com',
    initials: 'KM',
    role: 'Frontend Developer',
    score: 0,
    date: 'Dec 27, 2026',
    time: '09:45 AM',
    status: 'Processing',
    skillsMatched: 0,
    skillGaps: 0,
  },
  {
    id: 1002,
    member: 'Sneha Rao',
    email: 'sneha.rao@example.com',
    initials: 'SR',
    role: 'Data Engineer',
    score: 85,
    date: 'Dec 26, 2026',
    time: '03:22 PM',
    status: 'Completed',
    skillsMatched: 9,
    skillGaps: 2,
  },
  {
    id: 1001,
    member: 'Vikram Singh',
    email: 'vikram.singh@example.com',
    initials: 'VS',
    role: 'Backend Developer',
    score: 73,
    date: 'Dec 26, 2026',
    time: '10:15 AM',
    status: 'Completed',
    skillsMatched: 7,
    skillGaps: 4,
  },
];

export default function AdminActivityPage() {
  const [analyses] = useState(initialAnalyses);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [roleFilter, setRoleFilter] = useState('All roles');
  const [selectedAnalysis, setSelectedAnalysis] = useState<Analysis | null>(
    null
  );
  const [menuId, setMenuId] = useState<number | null>(null);

  const completedCount = analyses.filter(
    (item) => item.status === 'Completed'
  ).length;

  const processingCount = analyses.filter(
    (item) => item.status === 'Processing'
  ).length;

  const failedCount = analyses.filter(
    (item) => item.status === 'Failed'
  ).length;

  const completedAnalyses = analyses.filter(
    (item) => item.status === 'Completed'
  );

  const averageScore = completedAnalyses.length
    ? Math.round(
        completedAnalyses.reduce((sum, item) => sum + item.score, 0) /
          completedAnalyses.length
      )
    : 0;

  const roles = [...new Set(analyses.map((item) => item.role))];

  const filteredAnalyses = useMemo(() => {
    const query = search.toLowerCase().trim();

    return analyses.filter((item) => {
      const matchesSearch =
        item.member.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query) ||
        item.role.toLowerCase().includes(query) ||
        String(item.id).includes(query);

      const matchesStatus =
        statusFilter === 'All statuses' || item.status === statusFilter;

      const matchesRole =
        roleFilter === 'All roles' || item.role === roleFilter;

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [analyses, search, statusFilter, roleFilter]);

  const exportCsv = () => {
    const headers = [
      'Analysis ID',
      'Member',
      'Email',
      'Target Role',
      'Match Score',
      'Skills Matched',
      'Skill Gaps',
      'Date',
      'Time',
      'Status',
    ];

    const rows = filteredAnalyses.map((item) => [
      item.id,
      item.member,
      item.email,
      item.role,
      item.score,
      item.skillsMatched,
      item.skillGaps,
      item.date,
      item.time,
      item.status,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'skillspan-analysis-activity.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-activity-page">
      <div className="admin-activity-heading">
        <div>
          <div className="admin-eyebrow">
            ADMINISTRATION / ANALYSIS ACTIVITY
          </div>
          <h1>Analysis activity</h1>
          <p>
            Monitor resume analyses, review member results, and track platform
            activity.
          </p>
        </div>

        <button
          className="admin-activity-export"
          onClick={exportCsv}
        >
          <Download size={17} />
          Export report
        </button>
      </div>

      <div className="admin-activity-stats">
        <div className="admin-activity-stat">
          <div className="admin-activity-stat-icon">
            <FileText size={20} />
          </div>
          <div>
            <span>Total analyses</span>
            <strong>{analyses.length}</strong>
            <small>Recorded in sample data</small>
          </div>
        </div>

        <div className="admin-activity-stat">
          <div className="admin-activity-stat-icon completed">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span>Completed</span>
            <strong>{completedCount}</strong>
            <small>Successfully processed</small>
          </div>
        </div>

        <div className="admin-activity-stat">
          <div className="admin-activity-stat-icon processing">
            <Clock3 size={20} />
          </div>
          <div>
            <span>Processing</span>
            <strong>{processingCount}</strong>
            <small>Awaiting completion</small>
          </div>
        </div>

        <div className="admin-activity-stat">
          <div className="admin-activity-stat-icon score">
            <ChartNoAxesCombined size={20} />
          </div>
          <div>
            <span>Average match score</span>
            <strong>{averageScore}%</strong>
            <small>Completed analyses only</small>
          </div>
        </div>
      </div>

      <div className="admin-activity-summary">
        <div className="admin-activity-summary-main">
          <div className="admin-activity-summary-heading">
            <div>
              <h2>Analysis overview</h2>
              <p>Current distribution of analysis results.</p>
            </div>
            <span className="admin-activity-period">
              <CalendarDays size={14} />
              Sample records
            </span>
          </div>

          <div className="admin-activity-distribution">
            <div className="admin-activity-distribution-row">
              <div className="admin-activity-distribution-label">
                <span className="completed-dot" />
                <span>Completed</span>
                <strong>{completedCount}</strong>
              </div>
              <div className="admin-activity-distribution-track">
                <div
                  className="completed-fill"
                  style={{
                    width: `${(completedCount / analyses.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div className="admin-activity-distribution-row">
              <div className="admin-activity-distribution-label">
                <span className="processing-dot" />
                <span>Processing</span>
                <strong>{processingCount}</strong>
              </div>
              <div className="admin-activity-distribution-track">
                <div
                  className="processing-fill"
                  style={{
                    width: `${(processingCount / analyses.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div className="admin-activity-distribution-row">
              <div className="admin-activity-distribution-label">
                <span className="failed-dot" />
                <span>Failed</span>
                <strong>{failedCount}</strong>
              </div>
              <div className="admin-activity-distribution-track">
                <div
                  className="failed-fill"
                  style={{
                    width: `${(failedCount / analyses.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="admin-activity-insight">
          <div className="admin-activity-insight-icon">
            <Users size={19} />
          </div>
          <span>MEMBER ACTIVITY</span>
          <strong>{new Set(analyses.map((item) => item.email)).size}</strong>
          <p>Members represented in these sample analysis records.</p>
          <div className="admin-activity-insight-footer">
            <Activity size={15} />
            Platform activity snapshot
          </div>
        </div>
      </div>

      <section className="admin-activity-panel">
        <div className="admin-activity-toolbar">
          <div>
            <h2>Analysis records</h2>
            <p>View and inspect individual resume analysis activity.</p>
          </div>

          <div className="admin-activity-controls">
            <div className="admin-activity-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search member, role or ID"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="admin-activity-select">
              <Filter size={14} />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option>All statuses</option>
                <option>Completed</option>
                <option>Processing</option>
                <option>Failed</option>
              </select>
            </div>

            <div className="admin-activity-select role-select">
              <select
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
              >
                <option>All roles</option>
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="admin-activity-table-wrap">
          <table className="admin-activity-table">
            <thead>
              <tr>
                <th>ANALYSIS ID</th>
                <th>MEMBER</th>
                <th>TARGET ROLE</th>
                <th>MATCH SCORE</th>
                <th>SKILL GAPS</th>
                <th>DATE & TIME</th>
                <th>STATUS</th>
                <th></th>
              </tr>
            </thead>

            <tbody>
              {filteredAnalyses.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="admin-activity-id">
                      #{item.id}
                    </span>
                  </td>

                  <td>
                    <div className="admin-activity-member">
                      <div className="admin-activity-avatar">
                        {item.initials}
                      </div>
                      <div>
                        <strong>{item.member}</strong>
                        <span>{item.email}</span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <span className="admin-activity-role">
                      {item.role}
                    </span>
                  </td>

                  <td>
                    {item.status === 'Completed' ? (
                      <div className="admin-activity-score">
                        <strong>{item.score}%</strong>
                        <div>
                          <span
                            style={{
                              width: `${item.score}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="admin-activity-no-score">—</span>
                    )}
                  </td>

                  <td>
                    {item.status === 'Completed' ? (
                      <span className="admin-activity-gap-count">
                        {item.skillGaps} gaps
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>

                  <td>
                    <div className="admin-activity-date">
                      <strong>{item.date}</strong>
                      <span>{item.time}</span>
                    </div>
                  </td>

                  <td>
                    <span
                      className={`admin-activity-status ${item.status.toLowerCase()}`}
                    >
                      <span />
                      {item.status}
                    </span>
                  </td>

                  <td>
                    <div className="admin-activity-menu-wrap">
                      <button
                        className="admin-activity-menu-button"
                        onClick={() =>
                          setMenuId(menuId === item.id ? null : item.id)
                        }
                        aria-label={`Actions for analysis ${item.id}`}
                      >
                        <MoreHorizontal size={19} />
                      </button>

                      {menuId === item.id && (
                        <div className="admin-activity-menu">
                          <button
                            onClick={() => {
                              setSelectedAnalysis(item);
                              setMenuId(null);
                            }}
                          >
                            <Eye size={15} />
                            View details
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredAnalyses.length === 0 && (
            <div className="admin-activity-empty">
              <Search size={25} />
              <strong>No analysis records found</strong>
              <span>Try another search or adjust your filters.</span>
            </div>
          )}
        </div>

        <div className="admin-activity-table-footer">
          <span>
            Showing {filteredAnalyses.length} of {analyses.length} records
          </span>
          <span>Analysis activity · Sample data</span>
        </div>
      </section>

      {selectedAnalysis && (
        <div
          className="admin-activity-backdrop"
          onClick={() => setSelectedAnalysis(null)}
        >
          <section
            className="admin-activity-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-activity-modal-heading">
              <div>
                <span>ANALYSIS #{selectedAnalysis.id}</span>
                <h2>Analysis details</h2>
              </div>
              <button
                onClick={() => setSelectedAnalysis(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="admin-activity-detail-member">
              <div className="admin-activity-avatar large">
                {selectedAnalysis.initials}
              </div>
              <div>
                <strong>{selectedAnalysis.member}</strong>
                <span>{selectedAnalysis.email}</span>
              </div>
            </div>

            <div className="admin-activity-detail-grid">
              <div>
                <span>Target role</span>
                <strong>{selectedAnalysis.role}</strong>
              </div>
              <div>
                <span>Analysis status</span>
                <strong>{selectedAnalysis.status}</strong>
              </div>
              <div>
                <span>Match score</span>
                <strong>
                  {selectedAnalysis.status === 'Completed'
                    ? `${selectedAnalysis.score}%`
                    : 'Not available'}
                </strong>
              </div>
              <div>
                <span>Skills matched</span>
                <strong>
                  {selectedAnalysis.status === 'Completed'
                    ? selectedAnalysis.skillsMatched
                    : 'Not available'}
                </strong>
              </div>
              <div>
                <span>Skill gaps</span>
                <strong>
                  {selectedAnalysis.status === 'Completed'
                    ? selectedAnalysis.skillGaps
                    : 'Not available'}
                </strong>
              </div>
              <div>
                <span>Submitted</span>
                <strong>
                  {selectedAnalysis.date} · {selectedAnalysis.time}
                </strong>
              </div>
            </div>

            <button
              className="admin-primary-button admin-activity-close"
              onClick={() => setSelectedAnalysis(null)}
            >
              Close details
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
