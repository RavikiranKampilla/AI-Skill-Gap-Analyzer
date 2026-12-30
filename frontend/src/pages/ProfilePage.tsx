
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  GraduationCap,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Save,
  UserRound,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

type ProfileData = {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  education: string;
  institution: string;
  experience: string;
  targetRole: string;
  careerInterest: string;
  technicalSkills: string[];
  softSkills: string[];
};

function createProfile(name: string, email: string): ProfileData {
  return {
    fullName: name,
    email,
    phone: '',
    location: '',
    education: '',
    institution: '',
    experience: 'Entry level',
    targetRole: '',
    careerInterest: '',
    technicalSkills: [],
    softSkills: [],
  };
}

export default function ProfilePage() {
  const { user } = useAuth();

  const authenticatedName = user?.name?.trim() || '';
  const authenticatedEmail = user?.email || '';

  const [profile, setProfile] = useState<ProfileData>(() =>
    createProfile(authenticatedName, authenticatedEmail)
  );
  const [originalProfile, setOriginalProfile] = useState<ProfileData>(() =>
    createProfile(authenticatedName, authenticatedEmail)
  );
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const [skillType, setSkillType] = useState<
    'technicalSkills' | 'softSkills'
  >('technicalSkills');

  useEffect(() => {
    setProfile((current) => ({
      ...current,
      fullName: authenticatedName,
      email: authenticatedEmail,
    }));

    setOriginalProfile((current) => ({
      ...current,
      fullName: authenticatedName,
      email: authenticatedEmail,
    }));
  }, [authenticatedName, authenticatedEmail]);

  const updateField = (field: keyof ProfileData, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
    setSaved(false);
  };

  const addSkill = () => {
    const value = skillInput.trim();

    if (
      !value ||
      profile[skillType].some(
        (skill) => skill.toLowerCase() === value.toLowerCase()
      )
    ) {
      return;
    }

    setProfile((current) => ({
      ...current,
      [skillType]: [...current[skillType], value],
    }));

    setSkillInput('');
    setSaved(false);
  };

  const removeSkill = (
    type: 'technicalSkills' | 'softSkills',
    skill: string
  ) => {
    setProfile((current) => ({
      ...current,
      [type]: current[type].filter((item) => item !== skill),
    }));
    setSaved(false);
  };

  const saveProfile = () => {
    const updatedProfile = {
      ...profile,
      fullName: authenticatedName || profile.fullName,
      email: authenticatedEmail || profile.email,
    };

    setProfile(updatedProfile);
    setOriginalProfile(updatedProfile);
    setEditing(false);
    setSaved(true);
  };

  const cancelEditing = () => {
    setProfile(originalProfile);
    setEditing(false);
    setSkillInput('');
    setSaved(false);
  };

  const initials = profile.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <div className="profile-page">
      <div className="page-heading profile-page-heading">
        <div>
          <div className="eyebrow">YOUR WORKSPACE / PROFILE</div>
          <h1>Your profile</h1>
          <p>
            Manage your personal information, education and career preferences.
          </p>
        </div>

        <div className="profile-heading-actions">
          {editing ? (
            <>
              <button
                type="button"
                className="btn btn-outline"
                onClick={cancelEditing}
              >
                <X size={16} />
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-amber"
                onClick={saveProfile}
              >
                <Save size={16} />
                Save changes
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-amber"
              onClick={() => setEditing(true)}
            >
              <Pencil size={16} />
              Edit profile
            </button>
          )}
        </div>
      </div>

      {saved && (
        <div className="profile-success">
          <Check size={17} />
          Profile changes saved in this session.
        </div>
      )}

      <section className="profile-identity">
        <div className="profile-identity-main">
          <div className="profile-avatar">
            {initials || <UserRound size={30} />}
          </div>
          <div className="profile-identity-details">
            <h2>{profile.fullName || 'Your name'}</h2>
            <span className="profile-role">
              {profile.targetRole || 'Add your target role'}
            </span>
            <span className="profile-location">
              <MapPin size={15} />
              {profile.location || 'Add your location'}
            </span>
          </div>
        </div>

        <div className="profile-completion">
          <span className="eyebrow">PROFILE STATUS</span>
          <strong>Profile overview</strong>
          <span className="profile-status-pill">
            <Check size={13} />
            Personal details
          </span>
        </div>
      </section>

      <section className="profile-section">
        <div className="profile-section-heading">
          <div className="profile-section-icon">
            <UserRound size={20} />
          </div>
          <div>
            <span className="eyebrow">PERSONAL INFORMATION</span>
            <h3>Basic details</h3>
            <p>Keep your contact information up to date.</p>
          </div>
        </div>

        <div className="profile-form-grid">
          <label className="profile-field">
            <span>Full name</span>
            <input
              value={profile.fullName}
              disabled
              placeholder="Your name"
            />
          </label>

          <label className="profile-field">
            <span>Email address</span>
            <div className="profile-input-wrap">
              <Mail size={17} />
              <input
                type="email"
                value={profile.email}
                disabled
                placeholder="Your email address"
              />
            </div>
          </label>

          <label className="profile-field">
            <span>Phone number</span>
            <div className="profile-input-wrap">
              <Phone size={17} />
              <input
                value={profile.phone}
                disabled={!editing}
                placeholder="Add phone number"
                onChange={(event) =>
                  updateField('phone', event.target.value)
                }
              />
            </div>
          </label>

          <label className="profile-field">
            <span>Location</span>
            <div className="profile-input-wrap">
              <MapPin size={17} />
              <input
                value={profile.location}
                disabled={!editing}
                placeholder="Add your location"
                onChange={(event) =>
                  updateField('location', event.target.value)
                }
              />
            </div>
          </label>
        </div>
      </section>

      <section className="profile-section">
        <div className="profile-section-heading">
          <div className="profile-section-icon">
            <GraduationCap size={21} />
          </div>
          <div>
            <span className="eyebrow">EDUCATION &amp; EXPERIENCE</span>
            <h3>Academic background</h3>
            <p>Add your qualification and professional experience.</p>
          </div>
        </div>

        <div className="profile-form-grid">
          <label className="profile-field">
            <span>Highest qualification</span>
            <input
              value={profile.education}
              disabled={!editing}
              placeholder="Add qualification"
              onChange={(event) =>
                updateField('education', event.target.value)
              }
            />
          </label>

          <label className="profile-field">
            <span>Institution</span>
            <input
              value={profile.institution}
              disabled={!editing}
              placeholder="Add institution"
              onChange={(event) =>
                updateField('institution', event.target.value)
              }
            />
          </label>

          <label className="profile-field">
            <span>Experience level</span>
            <select
              value={profile.experience}
              disabled={!editing}
              onChange={(event) =>
                updateField('experience', event.target.value)
              }
            >
              <option>Entry level</option>
              <option>Less than 1 year</option>
              <option>1–3 years</option>
              <option>3–5 years</option>
              <option>More than 5 years</option>
            </select>
          </label>

          <label className="profile-field">
            <span>Career interest</span>
            <input
              value={profile.careerInterest}
              disabled={!editing}
              placeholder="Add career interest"
              onChange={(event) =>
                updateField('careerInterest', event.target.value)
              }
            />
          </label>
        </div>
      </section>

      <section className="profile-section">
        <div className="profile-section-heading">
          <div className="profile-section-icon">
            <BriefcaseBusiness size={20} />
          </div>
          <div>
            <span className="eyebrow">CAREER PREFERENCES</span>
            <h3>Your target role</h3>
            <p>Choose the career direction you want to work towards.</p>
          </div>
        </div>

        <div className="profile-form-grid profile-target-grid">
          <label className="profile-field">
            <span>Target job role</span>
            <select
              value={profile.targetRole}
              disabled={!editing}
              onChange={(event) =>
                updateField('targetRole', event.target.value)
              }
            >
              <option value="">Select a target role</option>
              <option>Data Analyst</option>
              <option>Business Analyst</option>
              <option>Software Developer</option>
              <option>Frontend Developer</option>
              <option>Backend Developer</option>
              <option>Full Stack Developer</option>
              <option>Data Engineer</option>
              <option>DevOps Engineer</option>
              <option>Machine Learning Engineer</option>
            </select>
          </label>
        </div>
      </section>

      <section className="profile-section">
        <div className="profile-section-heading">
          <div className="profile-section-icon">
            <BriefcaseBusiness size={20} />
          </div>
          <div>
            <span className="eyebrow">YOUR CAPABILITIES</span>
            <h3>Skills and strengths</h3>
            <p>
              Maintain the skills you want to include in your career profile.
            </p>
          </div>
        </div>

        <div className="profile-skill-group">
          <h4>Technical skills</h4>
          <div className="profile-skill-list">
            {profile.technicalSkills.length ? (
              profile.technicalSkills.map((skill) => (
                <span className="profile-skill-tag" key={skill}>
                  {skill}
                  {editing && (
                    <button
                      type="button"
                      onClick={() =>
                        removeSkill('technicalSkills', skill)
                      }
                      aria-label={`Remove ${skill}`}
                    >
                      <X size={13} />
                    </button>
                  )}
                </span>
              ))
            ) : (
              <span className="profile-empty-skills">
                No technical skills added yet.
              </span>
            )}
          </div>
        </div>

        <div className="profile-skill-group">
          <h4>Soft skills</h4>
          <div className="profile-skill-list">
            {profile.softSkills.length ? (
              profile.softSkills.map((skill) => (
                <span className="profile-skill-tag soft" key={skill}>
                  {skill}
                  {editing && (
                    <button
                      type="button"
                      onClick={() => removeSkill('softSkills', skill)}
                      aria-label={`Remove ${skill}`}
                    >
                      <X size={13} />
                    </button>
                  )}
                </span>
              ))
            ) : (
              <span className="profile-empty-skills">
                No soft skills added yet.
              </span>
            )}
          </div>
        </div>

        {editing && (
          <div className="profile-add-skill">
            <select
              value={skillType}
              onChange={(event) =>
                setSkillType(
                  event.target.value as
                    | 'technicalSkills'
                    | 'softSkills'
                )
              }
              aria-label="Skill category"
            >
              <option value="technicalSkills">Technical skill</option>
              <option value="softSkills">Soft skill</option>
            </select>
            <input
              value={skillInput}
              placeholder="Enter a skill"
              onChange={(event) => setSkillInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addSkill();
                }
              }}
            />
            <button
              type="button"
              className="btn btn-outline"
              onClick={addSkill}
            >
              Add skill
            </button>
          </div>
        )}
      </section>

      <section className="profile-next-panel">
        <div>
          <span className="eyebrow">KEEP YOUR PROFILE UP TO DATE</span>
          <h3>Ready to strengthen your career profile?</h3>
          <p>
            Review your resume and compare your skills against your target role.
          </p>
        </div>
        <Link to="/app/analysis" className="btn btn-amber">
          Review skill gaps
          <ArrowRight size={16} />
        </Link>
      </section>
    </div>
  );
}
