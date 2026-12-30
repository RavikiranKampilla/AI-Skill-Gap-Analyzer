
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Play,
  Target,
  TrendingUp,
  Circle,
} from 'lucide-react';
import { Link } from 'react-router-dom';

type LearningStatus = 'Not started' | 'In progress' | 'Completed';
type FilterType = 'All' | 'In progress' | 'Not started' | 'Completed';

type LearningTask = {
  id: number;
  title: string;
  skill: string;
  description: string;
  category: string;
  level: string;
  duration: string;
  week: string;
  priority: 'High priority' | 'Medium priority';
  status: LearningStatus;
};

const initialTasks: LearningTask[] = [
  {
    id: 1,
    title: 'SQL joins and relationships',
    skill: 'SQL',
    description:
      'Practise INNER JOIN, LEFT JOIN and combining data across multiple tables.',
    category: 'Technical',
    level: 'Intermediate',
    duration: '25 min',
    week: 'Week 1',
    priority: 'High priority',
    status: 'In progress',
  },
  {
    id: 2,
    title: 'SQL fundamentals skill check',
    skill: 'SQL',
    description:
      'Test your understanding of queries, filtering, grouping and joins.',
    category: 'Assessment',
    level: 'Beginner',
    duration: '15 min',
    week: 'Week 1',
    priority: 'High priority',
    status: 'Not started',
  },
  {
    id: 3,
    title: 'Introduction to Tableau',
    skill: 'Tableau',
    description:
      'Learn the workspace, connect datasets and create your first visualisation.',
    category: 'Technical',
    level: 'Beginner',
    duration: '40 min',
    week: 'Week 2',
    priority: 'High priority',
    status: 'Not started',
  },
  {
    id: 4,
    title: 'Building interactive dashboards',
    skill: 'Tableau',
    description:
      'Create charts, filters and dashboards to communicate data insights.',
    category: 'Practical',
    level: 'Intermediate',
    duration: '45 min',
    week: 'Week 2',
    priority: 'Medium priority',
    status: 'Not started',
  },
  {
    id: 5,
    title: 'Applied statistics for analysis',
    skill: 'Statistics',
    description:
      'Understand distributions, measures of central tendency and correlation.',
    category: 'Analytical',
    level: 'Intermediate',
    duration: '35 min',
    week: 'Week 3',
    priority: 'High priority',
    status: 'Not started',
  },
  {
    id: 6,
    title: 'Communicating data insights',
    skill: 'Communication',
    description:
      'Practise explaining findings and presenting recommendations clearly.',
    category: 'Soft skill',
    level: 'Intermediate',
    duration: '20 min',
    week: 'Week 4',
    priority: 'Medium priority',
    status: 'Not started',
  },
];

const filters: FilterType[] = [
  'All',
  'In progress',
  'Not started',
  'Completed',
];

export default function LearningPage() {
  const [tasks, setTasks] = useState<LearningTask[]>(initialTasks);
  const [activeFilter, setActiveFilter] = useState<FilterType>('All');

  const completedCount = tasks.filter(
    (task) => task.status === 'Completed'
  ).length;

  const inProgressCount = tasks.filter(
    (task) => task.status === 'In progress'
  ).length;

  const progress =
    tasks.length > 0
      ? Math.round((completedCount / tasks.length) * 100)
      : 0;

  const filteredTasks = useMemo(() => {
    if (activeFilter === 'All') return tasks;

    return tasks.filter((task) => task.status === activeFilter);
  }, [activeFilter, tasks]);

  const updateTaskStatus = (id: number) => {
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.id !== id) return task;

        return {
          ...task,
          status:
            task.status === 'Completed'
              ? 'Not started'
              : 'Completed',
        };
      })
    );
  };

  const startTask = (id: number) => {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === id && task.status === 'Not started'
          ? { ...task, status: 'In progress' }
          : task
      )
    );
  };

  const nextTask = tasks.find(
    (task) => task.status !== 'Completed'
  );

  return (
    <div className="learning-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / LEARNING</div>
          <h1>Your learning roadmap</h1>
          <p>
            Build the skills you need with a structured plan designed
            around your career goals.
          </p>
        </div>

        <Link to="/app/analysis" className="btn btn-amber">
          Review skill gaps <ArrowRight size={17} />
        </Link>
      </div>

      <section className="learning-overview">
        <div className="learning-overview-main">
          <div className="learning-overview-heading">
            <div>
              <span className="eyebrow">YOUR DEVELOPMENT PLAN</span>
              <h2>Data Analyst learning path</h2>
              <p>
                A focused roadmap to strengthen your priority skills.
              </p>
            </div>

            <div className="learning-progress-ring">
              <strong>{progress}%</strong>
              <span>COMPLETE</span>
            </div>
          </div>

          <div className="learning-progress-details">
            <div>
              <span>Overall progress</span>
              <strong>{completedCount} of {tasks.length} activities</strong>
            </div>

            <div className="learning-main-track">
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="learning-overview-stats">
            <div>
              <CheckCircle2 size={17} />
              <span>
                <strong>{completedCount}</strong> Completed
              </span>
            </div>

            <div>
              <Play size={16} />
              <span>
                <strong>{inProgressCount}</strong> In progress
              </span>
            </div>

            <div>
              <Circle size={15} />
              <span>
                <strong>{tasks.length - completedCount - inProgressCount}</strong>{' '}
                Remaining
              </span>
            </div>
          </div>
        </div>
      </section>

      {nextTask && (
        <section className="learning-next-step">
          <div className="learning-next-icon">
            <Target size={21} />
          </div>

          <div className="learning-next-copy">
            <span className="eyebrow">YOUR NEXT STEP</span>
            <h3>{nextTask.title}</h3>
            <p>
              {nextTask.skill} · {nextTask.duration} · {nextTask.level}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-dark"
            onClick={() => startTask(nextTask.id)}
            disabled={nextTask.status === 'In progress'}
          >
            {nextTask.status === 'In progress'
              ? 'In progress'
              : 'Start learning'}
            <ArrowRight size={16} />
          </button>
        </section>
      )}

      <section className="learning-plan-section">
        <div className="learning-plan-heading">
          <div>
            <span className="eyebrow">YOUR ROADMAP</span>
            <h2>Learning activities</h2>
            <p>
              Work through each activity and update your progress as
              you develop your skills.
            </p>
          </div>

          <div className="learning-plan-total">
            <BookOpen size={16} />
            {tasks.length} activities
          </div>
        </div>

        <div className="learning-filters">
          {filters.map((filter) => (
            <button
              type="button"
              key={filter}
              className={`learning-filter ${
                activeFilter === filter ? 'active' : ''
              }`}
              onClick={() => setActiveFilter(filter)}
            >
              {filter}
              {filter === 'All' && (
                <span>{tasks.length}</span>
              )}
              {filter === 'Completed' && (
                <span>{completedCount}</span>
              )}
            </button>
          ))}
        </div>

        {filteredTasks.length > 0 ? (
          <div className="learning-task-list">
            {filteredTasks.map((task, index) => (
              <article
                className={`learning-task-card ${
                  task.status === 'Completed' ? 'task-completed' : ''
                }`}
                key={task.id}
              >
                <div className="learning-task-number">
                  {task.status === 'Completed' ? (
                    <Check size={18} />
                  ) : (
                    String(index + 1).padStart(2, '0')
                  )}
                </div>

                <div className="learning-task-content">
                  <div className="learning-task-meta">
                    <span>{task.week}</span>
                    <span>{task.category}</span>
                    <span
                      className={`learning-priority ${
                        task.priority === 'High priority'
                          ? 'priority-high'
                          : 'priority-medium'
                      }`}
                    >
                      {task.priority}
                    </span>
                  </div>

                  <h3>{task.title}</h3>
                  <p>{task.description}</p>

                  <div className="learning-task-details">
                    <span>
                      <Target size={14} />
                      {task.skill}
                    </span>

                    <span>
                      <GraduationCap size={15} />
                      {task.level}
                    </span>

                    <span>
                      <Clock3 size={14} />
                      {task.duration}
                    </span>
                  </div>
                </div>

                <div className="learning-task-action">
                  <span
                    className={`learning-status ${
                      task.status === 'Completed'
                        ? 'status-completed'
                        : task.status === 'In progress'
                          ? 'status-progress'
                          : 'status-pending'
                    }`}
                  >
                    {task.status}
                  </span>

                  {task.status === 'Completed' ? (
                    <button
                      type="button"
                      className="learning-complete-button"
                      onClick={() => updateTaskStatus(task.id)}
                    >
                      Undo
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="learning-start-button"
                      onClick={() => {
                        if (task.status === 'Not started') {
                          startTask(task.id);
                        } else {
                          updateTaskStatus(task.id);
                        }
                      }}
                    >
                      {task.status === 'In progress'
                        ? 'Mark complete'
                        : 'Start'}
                      <ArrowRight size={15} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="learning-empty">
            <CheckCircle2 size={25} />
            <h3>No activities in this category</h3>
            <p>
              There are no activities matching the selected filter.
            </p>
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => setActiveFilter('All')}
            >
              View all activities
            </button>
          </div>
        )}
      </section>

      <section className="learning-footer-note">
        <div className="learning-footer-icon">
          <TrendingUp size={20} />
        </div>

        <div>
          <strong>Small steps lead to stronger career readiness.</strong>
          <p>
            Complete activities consistently and review your role
            assessment to see how your skills are progressing.
          </p>
        </div>

        <Link to="/app/progress">
          View progress <ArrowRight size={16} />
        </Link>
      </section>
    </div>
  );
}
