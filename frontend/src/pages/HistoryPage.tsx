import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  FileSearch,
  Search,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { recentAnalyses } from '../services/mockData';

type SortOption = 'newest' | 'highest' | 'lowest';

export default function HistoryPage() {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const analyses = useMemo(() => {
    const filtered = recentAnalyses.filter((item) =>
      item.role.toLowerCase().includes(search.trim().toLowerCase())
    );

    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest') return b.match - a.match;
      if (sortBy === 'lowest') return a.match - b.match;

      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [search, sortBy]);

  const total = recentAnalyses.length;

  const average =
    total > 0
      ? Math.round(
          recentAnalyses.reduce((sum, item) => sum + item.match, 0) / total
        )
      : 0;

  const highest =
    total > 0
      ? Math.max(...recentAnalyses.map((item) => item.match))
      : 0;

  return (
    <div className="history-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / HISTORY</div>
          <h1>Analysis history</h1>
          <p>
            Review your previous role assessments and track your career
            readiness over time.
          </p>
        </div>

        <Link to="/app/analysis" className="btn btn-amber">
          New analysis <ArrowRight size={17} />
        </Link>
      </div>

      <section className="history-stats">
        <article className="history-stat-card">
          <div className="history-stat-top">
            <span>TOTAL ANALYSES</span>
            <FileSearch size={19} />
          </div>
          <strong>{String(total).padStart(2, '0')}</strong>
          <small>Role assessments recorded</small>
        </article>

        <article className="history-stat-card">
          <div className="history-stat-top">
            <span>AVERAGE ROLE MATCH</span>
            <ChartNoAxesCombined size={19} />
          </div>
          <strong>{average}%</strong>
          <small>Across your recorded analyses</small>
        </article>

        <article className="history-stat-card">
          <div className="history-stat-top">
            <span>HIGHEST ROLE MATCH</span>
            <TrendingUp size={19} />
          </div>
          <strong>{highest}%</strong>
          <small>Your strongest assessment</small>
        </article>
      </section>

      <section className="panel history-records-panel">
        <div className="history-panel-heading">
          <div>
            <span className="eyebrow">YOUR RECORDS</span>
            <h3>Previous analyses</h3>
            <p>Search and review your previous career assessments.</p>
          </div>

          <span className="history-record-count">
            {analyses.length} {analyses.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        <div className="history-toolbar">
          <label className="history-search">
            <Search size={17} />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by target role..."
            />
          </label>

          <select
            className="history-sort"
            value={sortBy}
            onChange={(event) =>
              setSortBy(event.target.value as SortOption)
            }
          >
            <option value="newest">Newest first</option>
            <option value="highest">Highest match</option>
            <option value="lowest">Lowest match</option>
          </select>
        </div>

        {analyses.length > 0 ? (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Target role</th>
                  <th>Analysis date</th>
                  <th>Role match</th>
                  <th>Assessment</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {analyses.map((item, index) => (
                  <tr key={`${item.role}-${item.date}-${index}`}>
                    <td>
                      <div className="history-role-cell">
                        <div className="history-role-icon">
                          <Target size={18} />
                        </div>
                        <div>
                          <strong>{item.role}</strong>
                          <small>Career assessment</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="history-date">
                        <CalendarDays size={15} />
                        {item.date}
                      </span>
                    </td>

                    <td>
                      <div className="history-match-cell">
                        <strong>{item.match}%</strong>
                        <div className="history-match-track">
                          <span
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(0, item.match)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`history-status ${
                          item.match >= 75
                            ? 'strong'
                            : item.match >= 50
                              ? 'moderate'
                              : 'developing'
                        }`}
                      >
                        {item.match >= 75
                          ? 'Strong match'
                          : item.match >= 50
                            ? 'Good progress'
                            : 'Needs improvement'}
                      </span>
                    </td>

                    <td>
                      <Link
                        to="/app/analysis"
                        className="history-view-link"
                        title="Open role analysis"
                        aria-label={`Open ${item.role} analysis`}
                      >
                        <ArrowUpRight size={18} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="history-empty">
            <div className="history-empty-icon">
              <Search size={23} />
            </div>
            <h3>No analyses found</h3>
            <p>
              {search
                ? 'Try another role name or clear your search.'
                : 'Your previous assessments will appear here.'}
            </p>
            {search && (
              <button
                type="button"
                className="btn btn-dark"
                onClick={() => setSearch('')}
              >
                Clear search
              </button>
            )}
          </div>
        )}
      </section>

      <section className="history-tip">
        <div className="history-tip-icon">
          <TrendingUp size={20} />
        </div>

        <div>
          <strong>Keep building your career readiness</strong>
          <p>
            Strengthen your priority skills and run another assessment
            to measure your progress.
          </p>
        </div>

        <Link to="/app/analysis">
          Run an assessment <ArrowRight size={16} />
        </Link>
      </section>
    </div>
  );
}