
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  FileText,
  Plus,
  Search,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';

type Skill = {
  name: string;
  category: string;
  current: string;
  required: string;
};

const initialSkills: Skill[] = [
  { name: 'SQL', category: 'Technical', current: 'Intermediate', required: 'Advanced' },
  { name: 'Python', category: 'Technical', current: 'Advanced', required: 'Intermediate' },
  { name: 'Excel', category: 'Technical', current: 'Advanced', required: 'Advanced' },
  { name: 'Power BI', category: 'Technical', current: 'Beginner', required: 'Intermediate' },
  { name: 'Tableau', category: 'Technical', current: 'Not skilled', required: 'Intermediate' },
  { name: 'Statistics', category: 'Analytical', current: 'Beginner', required: 'Advanced' },
  { name: 'Data visualization', category: 'Analytical', current: 'Intermediate', required: 'Advanced' },
  { name: 'Communication', category: 'Soft skills', current: 'Intermediate', required: 'Intermediate' },
];

const roles = [
  'Data Analyst',
  'Software Developer',
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Data Engineer',
  'DevOps Engineer',
  'Machine Learning Engineer',
  'Product Analyst',
  'Business Analyst',
];

const levels = ['Not skilled', 'Beginner', 'Intermediate', 'Advanced'];

function getSkillStatus(skill: Skill) {
  const current = levels.indexOf(skill.current);
  const required = levels.indexOf(skill.required);

  if (current >= required) return 'Matched';
  if (current >= 1) return 'Partial';
  return 'Missing';
}

export default function AnalysisPage() {
  const [role, setRole] = useState('Data Analyst');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('All skills');
  const [search, setSearch] = useState('');
  const [skills, setSkills] = useState<Skill[]>(initialSkills);
  const [generated, setGenerated] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');

  const matched = skills.filter(
    skill => getSkillStatus(skill) === 'Matched'
  ).length;

  const partial = skills.filter(
    skill => getSkillStatus(skill) === 'Partial'
  ).length;

  const missing = skills.filter(
    skill => getSkillStatus(skill) === 'Missing'
  ).length;

  const percentage = Math.round(
    skills.reduce((total, skill) => {
      const current = Math.max(0, levels.indexOf(skill.current));
      const required = Math.max(1, levels.indexOf(skill.required));

      return total + Math.min(current / required, 1);
    }, 0) / Math.max(skills.length, 1) * 100
  );

  const filteredSkills = useMemo(() => {
    return skills.filter(skill => {
      const matchesCategory =
        category === 'All skills' || skill.category === category;

      const matchesSearch = skill.name
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [skills, category, search]);

  const prioritySkills = skills.filter(
    skill => getSkillStatus(skill) !== 'Matched'
  );

  function updateSkill(name: string, value: string) {
    setSkills(current =>
      current.map(skill =>
        skill.name === name
          ? { ...skill, current: value }
          : skill
      )
    );
    setGenerated(false);
  }

  function handleFile(file?: File) {
    if (!file) return;

    setError('');

    const valid = /\.(pdf|docx)$/i.test(file.name);

    if (!valid) {
      setError('Please select a valid PDF or DOCX file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('The file size must be 5 MB or less.');
      return;
    }

    if (file.size === 0) {
      setError('The selected file is empty.');
      return;
    }

    setFileName(file.name);
    setGenerated(false);
  }

  function generateAnalysis() {
    if (!role) {
      setError('Please select a target job role.');
      return;
    }

    setError('');
    setGenerated(true);
  }

  return (
    <div className="analysis-page">
      <div className="page-heading analysis-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / ROLE & GAP</div>
          <h1>Understand your skill gap</h1>
          <p>
            Compare your current abilities with the skills your target role requires.
          </p>
        </div>

        <Link to="/app/history" className="btn btn-dark">
          View history
          <ArrowRight size={16} />
        </Link>
      </div>

      <section className="panel analysis-setup">
        <div className="analysis-section-heading">
          <div className="analysis-section-icon">
            <BriefcaseBusiness size={20} />
          </div>

          <div>
            <span className="eyebrow">STEP 01 / TARGET ROLE</span>
            <h2>Choose your career direction</h2>
            <p>Select the role you want to work towards.</p>
          </div>
        </div>

        <label className="analysis-label" htmlFor="target-role">
          Target job role
        </label>

        <div className="analysis-select-wrap">
          <select
            id="target-role"
            className="analysis-select"
            value={role}
            onChange={event => {
              setRole(event.target.value);
              setGenerated(false);
            }}
          >
            {roles.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <ChevronDown size={18} />
        </div>

        <label className="analysis-label" htmlFor="job-description">
          Job description <span>Optional</span>
        </label>

        <textarea
          id="job-description"
          className="analysis-textarea"
          value={description}
          onChange={event => {
            setDescription(event.target.value);
            setGenerated(false);
          }}
          placeholder="Paste the job description here to compare your skills against the specific requirements..."
          rows={5}
        />

        <div className="analysis-upload">
          <input
            id="job-description-file"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={event => handleFile(event.target.files?.[0])}
            hidden
          />

          <label
            htmlFor="job-description-file"
            className="analysis-upload-label"
          >
            <Upload size={18} />
            <span>Upload job description</span>
          </label>

          {fileName && (
            <span className="analysis-file-name">
              <FileText size={15} />
              {fileName}

              <button
                type="button"
                onClick={() => setFileName('')}
                aria-label="Remove file"
              >
                <X size={15} />
              </button>
            </span>
          )}

          <small>PDF or DOCX · Maximum size 5 MB</small>
        </div>

        {error && (
          <p className="analysis-error" role="alert">
            {error}
          </p>
        )}
      </section>

      <section className="panel analysis-skills-panel">
        <div className="analysis-section-heading">
          <div className="analysis-section-icon">
            <Target size={20} />
          </div>

          <div>
            <span className="eyebrow">STEP 02 / SKILL ASSESSMENT</span>
            <h2>Review your current skills</h2>
            <p>
              Choose the proficiency level that best describes your experience.
            </p>
          </div>
        </div>

        <div className="analysis-skill-toolbar">
          <div className="analysis-search">
            <Search size={17} />

            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search skills..."
              aria-label="Search skills"
            />
          </div>

          <div className="analysis-filters">
            {['All skills', 'Technical', 'Analytical', 'Soft skills'].map(item => (
              <button
                type="button"
                key={item}
                className={category === item ? 'selected' : ''}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="analysis-skill-table">
          <div className="analysis-skill-table-head">
            <span>SKILL</span>
            <span>CATEGORY</span>
            <span>YOUR LEVEL</span>
            <span>REQUIRED LEVEL</span>
            <span>STATUS</span>
          </div>

          {filteredSkills.map(skill => {
            const status = getSkillStatus(skill);

            return (
              <div className="analysis-skill-row" key={skill.name}>
                <b>{skill.name}</b>

                <span className="analysis-category">
                  {skill.category}
                </span>

                <select
                  value={skill.current}
                  onChange={event =>
                    updateSkill(skill.name, event.target.value)
                  }
                  aria-label={`${skill.name} proficiency`}
                >
                  {levels.map(level => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>

                <span>{skill.required}</span>

                <span className={`analysis-status ${status.toLowerCase()}`}>
                  {status === 'Matched' && <Check size={13} />}
                  {status}
                </span>
              </div>
            );
          })}

          {filteredSkills.length === 0 && (
            <div className="analysis-empty">
              No matching skills found.
            </div>
          )}
        </div>

        <div className="analysis-add-skill">
          <Plus size={16} />
          <span>
            Skill assessment can be refined as you add more experience.
          </span>
        </div>

        <button
          type="button"
          className="btn btn-amber analysis-generate"
          onClick={generateAnalysis}
        >
          Generate skill gap analysis
          <ArrowRight size={17} />
        </button>
      </section>

      {generated && (
        <section className="analysis-results" aria-live="polite">
          <div className="analysis-results-heading">
            <div>
              <span className="eyebrow">STEP 03 / YOUR RESULTS</span>
              <h2>Your {role} skill gap</h2>
              <p>
                Based on the proficiency levels currently selected above.
              </p>
            </div>

            <span className="analysis-generated-label">
              <Check size={14} />
              Analysis generated
            </span>
          </div>

          <div className="analysis-result-grid">
            <div className="analysis-match-card">
              <span className="eyebrow">OVERALL ROLE MATCH</span>

              <div className="analysis-match-value">
                {percentage}%
              </div>

              <div className="analysis-match-track">
                <span style={{ width: `${percentage}%` }} />
              </div>

              <p>
                Your current skill assessment matches {matched} of {skills.length} required skills.
              </p>
            </div>

            <div className="analysis-result-stat">
              <span className="eyebrow">MATCHED SKILLS</span>
              <strong>{matched}</strong>
              <small>Requirements met</small>
            </div>

            <div className="analysis-result-stat">
              <span className="eyebrow">PARTIAL MATCHES</span>
              <strong>{partial}</strong>
              <small>Skills to improve</small>
            </div>

            <div className="analysis-result-stat">
              <span className="eyebrow">MISSING SKILLS</span>
              <strong>{missing}</strong>
              <small>Priority areas</small>
            </div>
          </div>

          <div className="panel analysis-priority-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">YOUR DEVELOPMENT AREAS</span>
                <h3>Skills that need attention</h3>
              </div>

              <Link to="/app/learning" className="subtle-link">
                Open learning roadmap
                <ArrowRight size={15} />
              </Link>
            </div>

            {prioritySkills.map(skill => {
              const status = getSkillStatus(skill);

              return (
                <div className="analysis-priority-row" key={skill.name}>
                  <div>
                    <b>{skill.name}</b>
                    <small>
                      {skill.current} → {skill.required}
                    </small>
                  </div>

                  <span className={`analysis-status ${status.toLowerCase()}`}>
                    {status}
                  </span>
                </div>
              );
            })}

            {prioritySkills.length === 0 && (
              <p className="analysis-all-matched">
                All assessed skills meet their required levels.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
