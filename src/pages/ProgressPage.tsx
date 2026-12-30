
import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';

type ActivityItem = {
  title: string;
  skill: string;
  date: string;
  duration: string;
  status: 'Completed' | 'In progress' | 'Not started';
};

const initialActivities: ActivityItem[] = [
  {
    title: 'SQL joins and relationships',
    skill: 'SQL',
    date: 'Dec 28, 2026',
    duration: '25 min',
    status: 'In progress',
  },
  {
    title: 'SQL fundamentals skill check',
    skill: 'SQL',
    date: 'Dec 29, 2026',
    duration: '15 min',
    status: 'Not started',
  },
  {
    title: 'Excel data analysis',
    skill: 'Excel',
    date: 'Dec 30, 2026',
    duration: '30 min',
    status: 'Not started',
  },
  {
    title: 'Introduction to Power BI',
    skill: 'Power BI',
    date: 'Jan 02, 2027',
    duration: '40 min',
    status: 'Not started',
  },
  {
    title: 'Statistics for data analysis',
    skill: 'Statistics',
    date: 'Jan 04, 2027',
    duration: '35 min',
    status: 'Not started',
  },
  {
    title: 'Data visualization practice',
    skill: 'Data visualization',
    date: 'Jan 06, 2027',
    duration: '30 min',
    status: 'Not started',
  },
];

const weeklyProgress = [
  { day: 'Mon', value: 20 },
  { day: 'Tue', value: 35 },
  { day: 'Wed', value: 25 },
  { day: 'Thu', value: 50 },
  { day: 'Fri', value: 40 },
  { day: 'Sat', value: 65 },
  { day: 'Sun', value: 30 },
];

export default function ProgressPage() {
  const [activities, setActivities] = useState(initialActivities);

  const completed = activities.filter(
    item => item.status === 'Completed'
  ).length;

  const inProgress = activities.filter(
    item => item.status === 'In progress'
  ).length;

  const remaining = activities.length - completed - inProgress;

  const progress = Math.round(
    (completed / activities.length) * 100
  );

  const totalTime = useMemo(() => {
    return activities
      .filter(item => item.status === 'Completed')
      .reduce((total, item) => {
        return total + Number(item.duration.split(' ')[0]);
      }, 0);
  }, [activities]);

  function markComplete(index: number) {
    setActivities(current =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, status: 'Completed' }
          : item
      )
    );
  }

  function startActivity(index: number) {
    setActivities(current =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        return {
          ...item,
          status: 'In progress',
        };
      })
    );
  }

  return (
    <div className="progress-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / PROGRESS</div>
          <h1>Your learning progress</h1>
          <p>
            Track your development activities and see how far you have come
            towards your career goals.
          </p>
        </div>

        <Link to="/app/learning" className="btn btn-amber">
          <BookOpen size={17} />
          Open learning plan
        </Link>
      </div>

      <section className="progress-overview">
        <div className="progress-overview-heading">
          <div>
            <span className="eyebrow">YOUR DEVELOPMENT JOURNEY</span>
            <h2>Data Analyst learning path</h2>
            <p>Build the skills required for your target career.</p>
          </div>

          <div className="progress-circle">
            <strong>{progress}%</strong>
            <span>COMPLETE</span>
          </div>
        </div>

        <div className="progress-bar-heading">
          <span>Overall progress</span>
          <strong>{completed} of {activities.length} activities</strong>
        </div>

        <div className="progress-track">
          <div
            className="progress-track-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="progress-legend">
          <span>
            <CheckCircle2 size={17} />
            <strong>{completed}</strong> Completed
          </span>

          <span>
            <Clock3 size={17} />
            <strong>{inProgress}</strong> In progress
          </span>

          <span>
            <Target size={17} />
            <strong>{remaining}</strong> Remaining
          </span>
        </div>
      </section>

      <div className="progress-stat-grid">
        <section className="panel progress-stat-card">
          <div className="progress-stat-heading">
            <span className="eyebrow">ACTIVITIES COMPLETED</span>
            <CheckCircle2 size={19} />
          </div>
          <strong>{completed.toString().padStart(2, '0')}</strong>
          <small>Out of {activities.length} planned activities</small>
        </section>

        <section className="panel progress-stat-card">
          <div className="progress-stat-heading">
            <span className="eyebrow">LEARNING TIME</span>
            <Clock3 size={19} />
          </div>
          <strong>{totalTime} min</strong>
          <small>Total time spent on completed activities</small>
        </section>

        <section className="panel progress-stat-card">
          <div className="progress-stat-heading">
            <span className="eyebrow">CURRENT STREAK</span>
            <TrendingUp size={19} />
          </div>
          <strong>{completed > 0 ? '1 day' : '0 days'}</strong>
          <small>Based on recorded learning activity</small>
        </section>
      </div>

      <div className="progress-content-grid">
        <section className="panel progress-activity-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR DEVELOPMENT</span>
              <h3>Learning activity</h3>
            </div>
            <span className="progress-count-label">
              {activities.length} activities
            </span>
          </div>

          <div className="progress-activity-list">
            {activities.map((item, index) => (
              <div className="progress-activity-row" key={item.title}>
                <div className="progress-activity-icon">
                  {item.status === 'Completed' ? (
                    <CheckCircle2 size={19} />
                  ) : (
                    <BookOpen size={19} />
                  )}
                </div>

                <div className="progress-activity-details">
                  <strong>{item.title}</strong>
                  <span>
                    {item.skill} · {item.duration}
                  </span>
                  <small>{item.date}</small>
                </div>

                <div className="progress-activity-actions">
                  <span
                    className={`status-pill ${
                      item.status === 'Completed'
                        ? 'completed'
                        : item.status === 'In progress'
                          ? 'progress'
                          : 'next'
                    }`}
                  >
                    {item.status}
                  </span>

                  {item.status === 'Completed' ? (
                    <span className="progress-completed-label">
                      <CheckCircle2 size={14} />
                      Done
                    </span>
                  ) : item.status === 'In progress' ? (
                    <button
                      type="button"
                      className="progress-action-button"
                      onClick={() => markComplete(index)}
                    >
                      Mark complete <ArrowRight size={14} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="progress-action-button"
                      onClick={() => startActivity(index)}
                    >
                      Start activity <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="progress-side-column">
          <section className="panel progress-week-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">WEEKLY OVERVIEW</span>
                <h3>Learning consistency</h3>
              </div>
              <Activity size={19} />
            </div>

            <div className="weekly-chart">
              {weeklyProgress.map(item => (
                <div className="weekly-chart-column" key={item.day}>
                  <strong>{item.value}%</strong>
                  <div className="weekly-chart-track">
                    <div
                      className="weekly-chart-fill"
                      style={{ height: `${item.value}%` }}
                    />
                  </div>
                  <span>{item.day}</span>
                </div>
              ))}
            </div>

            <p className="weekly-chart-note">
              Sample weekly activity data. Actual learning statistics will be
              connected through the backend.
            </p>
          </section>

          <section className="panel progress-goal-panel">
            <div className="progress-goal-icon">
              <Award size={21} />
            </div>

            <span className="eyebrow">YOUR CAREER GOAL</span>
            <h3>Become a Data Analyst</h3>
            <p>
              Complete your learning activities and strengthen the skills
              required for your target role.
            </p>

            <Link to="/app/analysis" className="subtle-link">
              Review skill gaps <ArrowRight size={15} />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
