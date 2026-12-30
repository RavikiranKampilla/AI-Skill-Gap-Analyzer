
import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Code2,
  GitCompareArrows,
  GraduationCap,
  Layers3,
  Plus,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';

type Skill = {
  name: string;
  category: string;
  level: number;
  required: number;
};

type CareerRole = {
  id: string;
  title: string;
  category: string;
  description: string;
  experience: string;
  salary: string;
  skills: Skill[];
};

const roles: CareerRole[] = [
  {
    id: 'frontend',
    title: 'Frontend Developer',
    category: 'Software Development',
    description: 'Build responsive interfaces and interactive web applications.',
    experience: '0–2 years',
    salary: '₹4–8 LPA',
    skills: [
      { name: 'HTML & CSS', category: 'Frontend', level: 4, required: 4 },
      { name: 'JavaScript', category: 'Frontend', level: 3, required: 4 },
      { name: 'React', category: 'Frontend', level: 3, required: 4 },
      { name: 'TypeScript', category: 'Frontend', level: 2, required: 3 },
      { name: 'REST APIs', category: 'Backend', level: 3, required: 3 },
      { name: 'Git', category: 'Tools', level: 3, required: 3 },
      { name: 'Testing', category: 'Tools', level: 1, required: 3 },
      { name: 'Responsive Design', category: 'Frontend', level: 4, required: 4 },
    ],
  },
  {
    id: 'backend',
    title: 'Backend Developer',
    category: 'Software Development',
    description: 'Develop server-side applications, APIs and database systems.',
    experience: '0–2 years',
    salary: '₹4–9 LPA',
    skills: [
      { name: 'Java', category: 'Programming', level: 4, required: 4 },
      { name: 'Spring Boot', category: 'Backend', level: 3, required: 4 },
      { name: 'REST APIs', category: 'Backend', level: 3, required: 4 },
      { name: 'SQL', category: 'Database', level: 3, required: 4 },
      { name: 'MongoDB', category: 'Database', level: 3, required: 3 },
      { name: 'Git', category: 'Tools', level: 3, required: 3 },
      { name: 'Docker', category: 'Tools', level: 1, required: 3 },
      { name: 'System Design', category: 'Architecture', level: 1, required: 3 },
    ],
  },
  {
    id: 'fullstack',
    title: 'Full Stack Developer',
    category: 'Software Development',
    description: 'Work across frontend, backend and application integration.',
    experience: '0–2 years',
    salary: '₹5–10 LPA',
    skills: [
      { name: 'HTML & CSS', category: 'Frontend', level: 4, required: 4 },
      { name: 'JavaScript', category: 'Frontend', level: 3, required: 4 },
      { name: 'React', category: 'Frontend', level: 3, required: 4 },
      { name: 'Java', category: 'Programming', level: 4, required: 4 },
      { name: 'Spring Boot', category: 'Backend', level: 3, required: 4 },
      { name: 'REST APIs', category: 'Backend', level: 3, required: 4 },
      { name: 'SQL', category: 'Database', level: 3, required: 3 },
      { name: 'Git', category: 'Tools', level: 3, required: 3 },
      { name: 'Docker', category: 'Tools', level: 1, required: 3 },
    ],
  },
  {
    id: 'data',
    title: 'Data Analyst',
    category: 'Data and Analytics',
    description: 'Transform business data into insights and useful reports.',
    experience: '0–2 years',
    salary: '₹3.5–7 LPA',
    skills: [
      { name: 'SQL', category: 'Database', level: 3, required: 4 },
      { name: 'Python', category: 'Programming', level: 3, required: 4 },
      { name: 'Excel', category: 'Analytics', level: 3, required: 4 },
      { name: 'Power BI', category: 'Analytics', level: 2, required: 4 },
      { name: 'Statistics', category: 'Analytics', level: 2, required: 3 },
      { name: 'Data Cleaning', category: 'Analytics', level: 3, required: 4 },
      { name: 'Data Visualisation', category: 'Analytics', level: 2, required: 4 },
      { name: 'Communication', category: 'Professional', level: 3, required: 3 },
    ],
  },
  {
    id: 'devops',
    title: 'DevOps Engineer',
    category: 'Cloud and Infrastructure',
    description: 'Automate deployment pipelines and manage cloud infrastructure.',
    experience: '0–2 years',
    salary: '₹4–9 LPA',
    skills: [
      { name: 'Linux', category: 'Infrastructure', level: 2, required: 4 },
      { name: 'Git', category: 'Tools', level: 3, required: 4 },
      { name: 'Docker', category: 'Infrastructure', level: 1, required: 4 },
      { name: 'Kubernetes', category: 'Infrastructure', level: 1, required: 3 },
      { name: 'CI/CD', category: 'Automation', level: 2, required: 4 },
      { name: 'AWS', category: 'Cloud', level: 2, required: 4 },
      { name: 'Networking', category: 'Infrastructure', level: 2, required: 3 },
      { name: 'Scripting', category: 'Programming', level: 2, required: 3 },
    ],
  },
];

const levelNames = ['Not assessed', 'Beginner', 'Basic', 'Intermediate', 'Advanced'];

function getMatch(role: CareerRole) {
  const total = role.skills.reduce((sum, skill) => sum + skill.required, 0);
  const achieved = role.skills.reduce(
    (sum, skill) => sum + Math.min(skill.level, skill.required),
    0
  );

  return Math.round((achieved / total) * 100);
}

function getSkillStatus(skill: Skill) {
  if (skill.level >= skill.required) return 'matched';
  if (skill.level >= skill.required - 1) return 'close';
  return 'gap';
}

export default function RoleComparisonPage() {
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'frontend',
    'backend',
  ]);
  const [activeTab, setActiveTab] = useState<'overview' | 'skills'>('overview');

  const selectedRoles = useMemo(
    () => selectedIds.map((id) => roles.find((role) => role.id === id)!).filter(Boolean),
    [selectedIds]
  );

  const toggleRole = (id: string) => {
    setSelectedIds((previous) => {
      if (previous.includes(id)) {
        return previous.length > 2
          ? previous.filter((item) => item !== id)
          : previous;
      }

      if (previous.length >= 3) return previous;
      return [...previous, id];
    });
  };

  const sharedSkills = useMemo(() => {
    if (selectedRoles.length < 2) return [];

    const firstRoleSkills = selectedRoles[0].skills.map((skill) => skill.name);

    return firstRoleSkills.filter((name) =>
      selectedRoles.every((role) =>
        role.skills.some((skill) => skill.name === name)
      )
    );
  }, [selectedRoles]);

  const allSkillNames = useMemo(() => {
    const names = selectedRoles.flatMap((role) =>
      role.skills.map((skill) => skill.name)
    );

    return [...new Set(names)];
  }, [selectedRoles]);

  const averageMatch = Math.round(
    selectedRoles.reduce((sum, role) => sum + getMatch(role), 0) /
      Math.max(selectedRoles.length, 1)
  );

  const bestRole = selectedRoles.reduce((best, role) =>
    getMatch(role) > getMatch(best) ? role : best
  , selectedRoles[0]);

  const [showRolePicker, setShowRolePicker] = useState(false);

  return (
    <div className="role-comparison-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / CAREER EXPLORATION</div>
          <h1>Career role comparison</h1>
          <p>
            Compare career paths, evaluate your skill readiness and discover
            which direction aligns with your current capabilities.
          </p>
        </div>
      </div>

      <section className="role-compare-banner">
        <div>
          <span className="eyebrow">MAKE YOUR NEXT CAREER MOVE</span>
          <h2>Compare paths. Find your direction.</h2>
          <p>
            Explore the skill requirements of different roles and understand
            where your current strengths can take you.
          </p>
        </div>
        <div className="role-compare-banner-icon">
          <GitCompareArrows size={42} />
        </div>
      </section>

      <section className="panel role-selection-panel">
        <div className="role-selection-heading">
          <div>
            <span className="eyebrow">COMPARISON SETUP</span>
            <h2>Select career roles</h2>
            <p>Choose two or three roles to compare side by side.</p>
          </div>
          <span className="role-selection-count">
            {selectedRoles.length} of 3 selected
          </span>
        </div>

        <div className="role-selected-list">
          {selectedRoles.map((role) => (
            <div className="role-selected-chip" key={role.id}>
              <BriefcaseBusiness size={15} />
              <span>{role.title}</span>
              <button
                type="button"
                onClick={() => toggleRole(role.id)}
                disabled={selectedRoles.length <= 2}
                aria-label={`Remove ${role.title}`}
              >
                <X size={14} />
              </button>
            </div>
          ))}

          {selectedRoles.length < 3 && (
            <button
              type="button"
              className="role-add-button"
              onClick={() => setShowRolePicker(!showRolePicker)}
            >
              <Plus size={15} />
              Add another role
              <ChevronDown size={14} />
            </button>
          )}
        </div>

        {showRolePicker && (
          <div className="role-picker">
            {roles
              .filter((role) => !selectedIds.includes(role.id))
              .map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    toggleRole(role.id);
                    setShowRolePicker(false);
                  }}
                >
                  <span>
                    <strong>{role.title}</strong>
                    <small>{role.category}</small>
                  </span>
                  <Plus size={16} />
                </button>
              ))}
          </div>
        )}

        <div className="role-compare-presets">
          <span>Quick comparisons</span>
          <button
            type="button"
            onClick={() => setSelectedIds(['frontend', 'backend'])}
          >
            Frontend vs Backend
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(['backend', 'fullstack'])}
          >
            Backend vs Full Stack
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(['data', 'devops'])}
          >
            Data vs DevOps
          </button>
        </div>
      </section>

      <div className="role-comparison-tabs">
        <button
          className={activeTab === 'overview' ? 'active' : ''}
          onClick={() => setActiveTab('overview')}
        >
          <Target size={16} />
          Role overview
        </button>
        <button
          className={activeTab === 'skills' ? 'active' : ''}
          onClick={() => setActiveTab('skills')}
        >
          <Layers3 size={16} />
          Skill comparison
        </button>
      </div>

      {activeTab === 'overview' ? (
        <>
          <div className="role-overview-grid">
            {selectedRoles.map((role) => {
              const match = getMatch(role);

              return (
                <article className="panel role-overview-card" key={role.id}>
                  <div className="role-overview-card-top">
                    <span className="role-card-icon">
                      <BriefcaseBusiness size={21} />
                    </span>
                    <span className="role-card-category">{role.category}</span>
                  </div>

                  <h3>{role.title}</h3>
                  <p>{role.description}</p>

                  <div className="role-match-display">
                    <div>
                      <strong>{match}%</strong>
                      <span>Skill match</span>
                    </div>
                    <div
                      className="role-match-ring"
                      style={{
                        background: `conic-gradient(#c99a4b ${match * 3.6}deg, #eee9df 0deg)`,
                      }}
                    >
                      <span>{match}%</span>
                    </div>
                  </div>

                  <div className="role-match-track">
                    <span style={{ width: `${match}%` }} />
                  </div>

                  <div className="role-overview-meta">
                    <div>
                      <span>Experience</span>
                      <strong>{role.experience}</strong>
                    </div>
                    <div>
                      <span>Indicative salary</span>
                      <strong>{role.salary}</strong>
                    </div>
                  </div>

                  <div className="role-card-summary">
                    <span>
                      <CheckCircle2 size={14} />
                      {role.skills.filter((skill) => skill.level >= skill.required).length} matched skills
                    </span>
                    <span>
                      <CircleAlert size={14} />
                      {role.skills.filter((skill) => skill.level < skill.required).length} skill gaps
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <section className="role-insight-grid">
            <div className="panel role-insight-card">
              <div className="role-insight-icon">
                <TrendingUp size={19} />
              </div>
              <span className="eyebrow">HIGHEST CURRENT MATCH</span>
              <h3>{bestRole.title}</h3>
              <p>
                This role has the highest calculated skill match among your
                selected career options.
              </p>
              <strong>{getMatch(bestRole)}% match</strong>
            </div>

            <div className="panel role-insight-card">
              <div className="role-insight-icon">
                <Layers3 size={19} />
              </div>
              <span className="eyebrow">SHARED SKILL FOUNDATION</span>
              <h3>{sharedSkills.length} common skills</h3>
              <p>
                Skills that appear across all selected roles can support
                multiple career directions.
              </p>
              <div className="role-shared-tags">
                {sharedSkills.length ? sharedSkills.slice(0, 5).map((skill) => (
                  <span key={skill}>{skill}</span>
                )) : <span>No common skills found</span>}
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="panel role-skill-comparison">
          <div className="role-skill-heading">
            <div>
              <h2>Skill-by-skill comparison</h2>
              <p>
                Compare your current proficiency against the requirements
                for each selected role.
              </p>
            </div>
            <span className="role-skill-count">
              {allSkillNames.length} unique skills
            </span>
          </div>

          <div className="role-skill-table-wrap">
            <table className="role-skill-table">
              <thead>
                <tr>
                  <th>Skill</th>
                  {selectedRoles.map((role) => (
                    <th key={role.id}>{role.title}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allSkillNames.map((name) => (
                  <tr key={name}>
                    <td>
                      <strong>{name}</strong>
                    </td>
                    {selectedRoles.map((role) => {
                      const skill = role.skills.find((item) => item.name === name);

                      return (
                        <td key={role.id}>
                          {skill ? (
                            <div className={`role-skill-status ${getSkillStatus(skill)}`}>
                              {getSkillStatus(skill) === 'matched' ? (
                                <Check size={14} />
                              ) : getSkillStatus(skill) === 'close' ? (
                                <CircleAlert size={14} />
                              ) : (
                                <X size={14} />
                              )}
                              <span>
                                {levelNames[skill.level]} / {levelNames[skill.required]}
                              </span>
                            </div>
                          ) : (
                            <span className="role-not-required">Not required</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="role-skill-legend">
            <span><i className="matched" /> Meets requirement</span>
            <span><i className="close" /> Near requirement</span>
            <span><i className="gap" /> Skill gap</span>
          </div>
        </section>
      )}

      <section className="panel role-gap-section">
        <div className="role-gap-heading">
          <div>
            <span className="eyebrow">DEVELOPMENT PRIORITIES</span>
            <h2>Skills to strengthen</h2>
            <p>
              Review the most important gaps across your selected career paths.
            </p>
          </div>
          <span className="role-gap-label">Based on sample profile</span>
        </div>

        <div className="role-gap-grid">
          {selectedRoles.map((role) => {
            const gaps = role.skills.filter(
              (skill) => skill.level < skill.required
            );

            return (
              <div className="role-gap-card" key={role.id}>
                <h3>{role.title}</h3>
                <span>{gaps.length} skills to improve</span>
                {gaps.length ? (
                  <div className="role-gap-tags">
                    {gaps.map((skill) => (
                      <span key={skill.name}>{skill.name}</span>
                    ))}
                  </div>
                ) : (
                  <p className="role-no-gaps">Your sample profile meets all listed skill requirements.</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="role-comparison-footer">
        <div>
          <GraduationCap size={18} />
          <span>
            Build skills shared across multiple career paths to keep your
            options open.
          </span>
        </div>
        <button
          type="button"
          className="btn btn-amber"
          onClick={() => window.location.assign('/app/learning')}
        >
          Explore learning roadmap
          <ArrowLeftRight size={16} />
        </button>
      </div>

      <div className="role-comparison-disclaimer">
        <CircleAlert size={14} />
        Comparison values are illustrative sample data for frontend demonstration.
        Salary ranges are indicative examples, not verified market estimates.
      </div>
    </div>
  );
}
