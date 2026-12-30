import {
  ArrowDown,
  ArrowLeft,
  Award,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Lightbulb,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const skillSummary = [
  { name: 'Java', level: 'Advanced', score: 85, status: 'Strong' },
  { name: 'React', level: 'Intermediate', score: 68, status: 'Developing' },
  { name: 'SQL', level: 'Intermediate', score: 72, status: 'Developing' },
  { name: 'Spring Boot', level: 'Beginner', score: 35, status: 'Gap' },
  { name: 'Docker', level: 'Beginner', score: 30, status: 'Gap' },
  { name: 'REST APIs', level: 'Intermediate', score: 65, status: 'Developing' },
];

const recommendations = [
  {
    title: 'Spring Boot and REST API Development',
    category: 'Backend development',
    duration: '3–4 weeks',
    description:
      'Build practical experience with Spring Boot, REST endpoints, dependency injection and database integration.',
  },
  {
    title: 'Docker Fundamentals',
    category: 'DevOps',
    duration: '1–2 weeks',
    description:
      'Understand containerization, Docker images, containers and basic application deployment workflows.',
  },
  {
    title: 'Advanced React Development',
    category: 'Frontend development',
    duration: '2–3 weeks',
    description:
      'Strengthen component architecture, state management, reusable components and API integration.',
  },
];

const gaps = [
  { skill: 'Spring Boot', current: 35, required: 80, difference: 45 },
  { skill: 'Docker', current: 30, required: 70, difference: 40 },
  { skill: 'React', current: 68, required: 85, difference: 17 },
  { skill: 'REST APIs', current: 65, required: 80, difference: 15 },
];

export default function ReportPage() {
  const navigate = useNavigate();

  const handleDownload = () => {
    window.print();
  };

  return (
    <div className="report-page">
      <div className="report-actions">
        <button
          className="report-back-btn"
          onClick={() => navigate('/app/analysis')}
        >
          <ArrowLeft size={16} />
          Back to analysis
        </button>

        <button className="report-download-btn" onClick={handleDownload}>
          <Download size={17} />
          Download PDF
        </button>
      </div>

      <section className="report-heading">
        <div>
          <div className="report-eyebrow">
            <FileText size={15} />
            CAREER READINESS REPORT
          </div>
          <h1>Skill Gap Analysis Report</h1>
          <p>
            A structured overview of your current skills, target role
            requirements and recommended areas for improvement.
          </p>
        </div>

        <div className="report-document-mark">
          <FileText size={31} />
          <span>SKILLSPAN</span>
        </div>
      </section>

      <section className="report-meta">
        <div>
          <span>REPORT TYPE</span>
          <strong>Skill Gap Analysis</strong>
        </div>
        <div>
          <span>TARGET ROLE</span>
          <strong>Full Stack Developer</strong>
        </div>
        <div>
          <span>REPORT STATUS</span>
          <strong className="report-status">
            <CheckCircle2 size={14} />
            Preview
          </strong>
        </div>
      </section>

      <section className="report-section">
        <div className="report-section-heading">
          <div>
            <span className="report-section-number">01 / OVERVIEW</span>
            <h2>Career readiness snapshot</h2>
          </div>
          <Target size={21} />
        </div>

        <div className="report-overview-grid">
          <div className="report-match-card">
            <span>Overall skill match</span>
            <div className="report-match-number">
              64<small>%</small>
            </div>
            <div className="report-match-track">
              <span style={{ width: '64%' }} />
            </div>
            <p>Illustrative match against the selected role requirements.</p>
          </div>

          <div className="report-metric-card">
            <div className="report-metric-icon">
              <Award size={19} />
            </div>
            <strong>6</strong>
            <span>Skills assessed</span>
          </div>

          <div className="report-metric-card">
            <div className="report-metric-icon">
              <TrendingUp size={19} />
            </div>
            <strong>2</strong>
            <span>Strong skills</span>
          </div>

          <div className="report-metric-card">
            <div className="report-metric-icon">
              <Target size={19} />
            </div>
            <strong>4</strong>
            <span>Skills to improve</span>
          </div>
        </div>
      </section>

      <section className="report-section">
        <div className="report-section-heading">
          <div>
            <span className="report-section-number">02 / SKILL PROFILE</span>
            <h2>Current skill assessment</h2>
          </div>
          <BriefcaseBusiness size={21} />
        </div>

        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>Skill</th>
                <th>Proficiency</th>
                <th>Current level</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {skillSummary.map((skill) => (
                <tr key={skill.name}>
                  <td>{skill.name}</td>
                  <td>{skill.level}</td>
                  <td>
                    <div className="report-table-score">
                      <div className="report-mini-track">
                        <span style={{ width: `${skill.score}%` }} />
                      </div>
                      <strong>{skill.score}%</strong>
                    </div>
                  </td>
                  <td>
                    <span className={`report-skill-status ${skill.status.toLowerCase()}`}>
                      {skill.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="report-section">
        <div className="report-section-heading">
          <div>
            <span className="report-section-number">03 / GAP ANALYSIS</span>
            <h2>Skills requiring improvement</h2>
          </div>
          <ArrowDown size={21} />
        </div>

        <div className="report-gap-list">
          {gaps.map((gap) => (
            <div className="report-gap-item" key={gap.skill}>
              <div className="report-gap-top">
                <strong>{gap.skill}</strong>
                <span>{gap.difference}% gap</span>
              </div>
              <div className="report-gap-track">
                <span style={{ width: `${gap.current}%` }} />
                <i style={{ left: `${gap.required}%` }} />
              </div>
              <div className="report-gap-labels">
                <span>Current: {gap.current}%</span>
                <span>Target: {gap.required}%</span>
              </div>
            </div>
          ))}
        </div>

        <div className="report-insight">
          <Lightbulb size={19} />
          <p>
            <strong>Key observation</strong>
            Spring Boot and Docker show the largest gaps in this sample
            assessment. Prioritising these areas may help improve readiness
            for the selected role.
          </p>
        </div>
      </section>

      <section className="report-section">
        <div className="report-section-heading">
          <div>
            <span className="report-section-number">04 / ACTION PLAN</span>
            <h2>Recommended learning path</h2>
          </div>
          <BookOpen size={21} />
        </div>

        <div className="report-recommendations">
          {recommendations.map((item, index) => (
            <div className="report-recommendation" key={item.title}>
              <div className="report-recommendation-number">
                {String(index + 1).padStart(2, '0')}
              </div>
              <div className="report-recommendation-content">
                <div className="report-recommendation-top">
                  <span>{item.category}</span>
                  <small>{item.duration}</small>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="report-conclusion">
        <div className="report-conclusion-icon">
          <GraduationCap size={23} />
        </div>
        <div>
          <span>YOUR NEXT STEP</span>
          <h2>Turn your skill gaps into a learning plan.</h2>
          <p>
            Focus on the identified improvement areas, practise through
            projects and reassess your skills as you progress.
          </p>
          <button
            className="report-learning-btn"
            onClick={() => navigate('/app/learning')}
          >
            View learning roadmap
            <ArrowLeft size={15} className="report-forward-icon" />
          </button>
        </div>
      </section>

      <footer className="report-footer">
        <span>SKILLSPAN · CAREER READINESS PLATFORM</span>
        <span>Illustrative report preview · Not an official assessment</span>
      </footer>
    </div>
  );
}