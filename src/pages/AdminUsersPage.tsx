
import { useMemo, useState } from 'react';
import {
  Search,
  Users,
  ShieldCheck,
  UserRound,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  X,
  Check,
  ChevronDown,
  Mail,
  CalendarDays,
  Ban,
  UserCheck,
} from 'lucide-react';

type Member = {
  id: number;
  name: string;
  email: string;
  initials: string;
  role: 'User' | 'Admin';
  status: 'Active' | 'Suspended';
  joined: string;
  analyses: number;
  lastActive: string;
};

const initialMembers: Member[] = [
  {
    id: 1,
    name: 'Maya Patel',
    email: 'maya.patel@example.com',
    initials: 'MP',
    role: 'User',
    status: 'Active',
    joined: 'Dec 02, 2026',
    analyses: 8,
    lastActive: 'Today',
  },
  {
    id: 2,
    name: 'Arjun Sharma',
    email: 'arjun.sharma@example.com',
    initials: 'AS',
    role: 'User',
    status: 'Active',
    joined: 'Nov 28, 2026',
    analyses: 5,
    lastActive: 'Yesterday',
  },
  {
    id: 3,
    name: 'Priya Reddy',
    email: 'priya.reddy@example.com',
    initials: 'PR',
    role: 'Admin',
    status: 'Active',
    joined: 'Nov 20, 2026',
    analyses: 12,
    lastActive: 'Today',
  },
  {
    id: 4,
    name: 'Rahul Verma',
    email: 'rahul.verma@example.com',
    initials: 'RV',
    role: 'User',
    status: 'Suspended',
    joined: 'Nov 15, 2026',
    analyses: 2,
    lastActive: 'Dec 12, 2026',
  },
  {
    id: 5,
    name: 'Ananya Iyer',
    email: 'ananya.iyer@example.com',
    initials: 'AI',
    role: 'User',
    status: 'Active',
    joined: 'Nov 10, 2026',
    analyses: 6,
    lastActive: 'Dec 27, 2026',
  },
  {
    id: 6,
    name: 'Karan Mehta',
    email: 'karan.mehta@example.com',
    initials: 'KM',
    role: 'User',
    status: 'Active',
    joined: 'Oct 30, 2026',
    analyses: 3,
    lastActive: 'Dec 26, 2026',
  },
  {
    id: 7,
    name: 'Sneha Rao',
    email: 'sneha.rao@example.com',
    initials: 'SR',
    role: 'User',
    status: 'Active',
    joined: 'Oct 22, 2026',
    analyses: 9,
    lastActive: 'Dec 25, 2026',
  },
];

export default function AdminUsersPage() {
  const [members, setMembers] = useState(initialMembers);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All roles');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [menuId, setMenuId] = useState<number | null>(null);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    member: Member;
    action: 'suspend' | 'activate' | 'delete';
  } | null>(null);

  const filteredMembers = useMemo(() => {
    const query = search.toLowerCase().trim();

    return members.filter((member) => {
      const matchesSearch =
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query);

      const matchesRole =
        roleFilter === 'All roles' || member.role === roleFilter;

      const matchesStatus =
        statusFilter === 'All statuses' || member.status === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [members, search, roleFilter, statusFilter]);

  const activeCount = members.filter(
    (member) => member.status === 'Active'
  ).length;

  const adminCount = members.filter(
    (member) => member.role === 'Admin'
  ).length;

  const totalAnalyses = members.reduce(
    (sum, member) => sum + member.analyses,
    0
  );

  const updateMember = (
    id: number,
    changes: Partial<Member>
  ) => {
    setMembers((current) =>
      current.map((member) =>
        member.id === id ? { ...member, ...changes } : member
      )
    );
  };

  const handleConfirmAction = () => {
    if (!confirmAction) return;

    const { member, action } = confirmAction;

    if (action === 'delete') {
      setMembers((current) =>
        current.filter((item) => item.id !== member.id)
      );
    }

    if (action === 'suspend') {
      updateMember(member.id, { status: 'Suspended' });
    }

    if (action === 'activate') {
      updateMember(member.id, { status: 'Active' });
    }

    setConfirmAction(null);
    setMenuId(null);
    setSelectedMember(null);
  };

  const saveMemberRole = () => {
    if (!editingMember) return;

    updateMember(editingMember.id, {
      role: editingMember.role,
    });

    setEditingMember(null);
  };

  return (
    <div className="admin-users-page">
      <div className="admin-users-heading">
        <div>
          <div className="admin-eyebrow">ADMINISTRATION / USER ACCESS</div>
          <h1>User access</h1>
          <p>
            Manage member accounts, review activity, and control platform access.
          </p>
        </div>
      </div>

      <div className="admin-users-stats">
        <div className="admin-users-stat">
          <div className="admin-users-stat-icon">
            <Users size={20} />
          </div>
          <div>
            <span>Total members</span>
            <strong>{members.length}</strong>
            <small>Registered accounts</small>
          </div>
        </div>

        <div className="admin-users-stat">
          <div className="admin-users-stat-icon">
            <UserCheck size={20} />
          </div>
          <div>
            <span>Active accounts</span>
            <strong>{activeCount}</strong>
            <small>Currently active</small>
          </div>
        </div>

        <div className="admin-users-stat">
          <div className="admin-users-stat-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <span>Administrators</span>
            <strong>{adminCount}</strong>
            <small>Privileged accounts</small>
          </div>
        </div>

        <div className="admin-users-stat">
          <div className="admin-users-stat-icon">
            <CalendarDays size={20} />
          </div>
          <div>
            <span>Total analyses</span>
            <strong>{totalAnalyses}</strong>
            <small>Across sample accounts</small>
          </div>
        </div>
      </div>

      <section className="admin-users-panel">
        <div className="admin-users-toolbar">
          <div>
            <h2>All members</h2>
            <p>Review account information and access permissions.</p>
          </div>

          <div className="admin-users-controls">
            <div className="admin-users-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search members"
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

            <div className="admin-users-select">
              <select
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
              >
                <option>All roles</option>
                <option>User</option>
                <option>Admin</option>
              </select>
              <ChevronDown size={15} />
            </div>

            <div className="admin-users-select">
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option>All statuses</option>
                <option>Active</option>
                <option>Suspended</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>
        </div>

        <div className="admin-users-table-wrap">
          <table className="admin-users-table">
            <thead>
              <tr>
                <th>MEMBER</th>
                <th>ROLE</th>
                <th>STATUS</th>
                <th>JOINED</th>
                <th>ANALYSES</th>
                <th>LAST ACTIVE</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.map((member) => (
                <tr key={member.id}>
                  <td>
                    <div className="admin-member-cell">
                      <div className="admin-member-avatar">
                        {member.initials}
                      </div>
                      <div>
                        <strong>{member.name}</strong>
                        <span>{member.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`admin-member-role ${
                        member.role === 'Admin' ? 'admin' : ''
                      }`}
                    >
                      {member.role === 'Admin' && (
                        <ShieldCheck size={13} />
                      )}
                      {member.role}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`admin-member-status ${
                        member.status === 'Active' ? 'active' : 'suspended'
                      }`}
                    >
                      <span />
                      {member.status}
                    </span>
                  </td>
                  <td>{member.joined}</td>
                  <td>{member.analyses}</td>
                  <td>{member.lastActive}</td>
                  <td>
                    <div className="admin-member-menu-wrap">
                      <button
                        className="admin-member-menu-button"
                        onClick={() =>
                          setMenuId(
                            menuId === member.id ? null : member.id
                          )
                        }
                        aria-label={`Actions for ${member.name}`}
                      >
                        <MoreHorizontal size={19} />
                      </button>

                      {menuId === member.id && (
                        <div className="admin-member-menu">
                          <button
                            onClick={() => {
                              setSelectedMember(member);
                              setMenuId(null);
                            }}
                          >
                            <Eye size={15} />
                            View details
                          </button>
                          <button
                            onClick={() => {
                              setEditingMember(member);
                              setMenuId(null);
                            }}
                          >
                            <Pencil size={15} />
                            Change role
                          </button>
                          {member.status === 'Active' ? (
                            <button
                              className="warning"
                              onClick={() =>
                                setConfirmAction({
                                  member,
                                  action: 'suspend',
                                })
                              }
                            >
                              <Ban size={15} />
                              Suspend account
                            </button>
                          ) : (
                            <button
                              onClick={() =>
                                setConfirmAction({
                                  member,
                                  action: 'activate',
                                })
                              }
                            >
                              <UserCheck size={15} />
                              Activate account
                            </button>
                          )}
                          <button
                            className="delete"
                            onClick={() =>
                              setConfirmAction({
                                member,
                                action: 'delete',
                              })
                            }
                          >
                            <Trash2 size={15} />
                            Delete member
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredMembers.length === 0 && (
            <div className="admin-users-empty">
              <Search size={25} />
              <strong>No members found</strong>
              <span>Try changing your search or filters.</span>
            </div>
          )}
        </div>

        <div className="admin-users-footer">
          <span>
            Showing {filteredMembers.length} of {members.length} members
          </span>
          <span>User directory · Sample data</span>
        </div>
      </section>

      {selectedMember && (
        <div
          className="admin-users-backdrop"
          onClick={() => setSelectedMember(null)}
        >
          <section
            className="admin-users-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-users-modal-heading">
              <div>
                <span>MEMBER INFORMATION</span>
                <h2>Account details</h2>
              </div>
              <button
                onClick={() => setSelectedMember(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="admin-member-profile">
              <div className="admin-member-avatar large">
                {selectedMember.initials}
              </div>
              <h3>{selectedMember.name}</h3>
              <span>{selectedMember.email}</span>
              <div className="admin-member-profile-tags">
                <span>{selectedMember.role}</span>
                <span
                  className={
                    selectedMember.status === 'Active' ? 'active' : 'suspended'
                  }
                >
                  {selectedMember.status}
                </span>
              </div>
            </div>

            <div className="admin-member-detail-grid">
              <div>
                <span>Joined</span>
                <strong>{selectedMember.joined}</strong>
              </div>
              <div>
                <span>Analyses completed</span>
                <strong>{selectedMember.analyses}</strong>
              </div>
              <div>
                <span>Last active</span>
                <strong>{selectedMember.lastActive}</strong>
              </div>
              <div>
                <span>Account type</span>
                <strong>{selectedMember.role}</strong>
              </div>
            </div>

            <button
              className="admin-primary-button admin-member-done"
              onClick={() => setSelectedMember(null)}
            >
              Close details
            </button>
          </section>
        </div>
      )}

      {editingMember && (
        <div
          className="admin-users-backdrop"
          onClick={() => setEditingMember(null)}
        >
          <section
            className="admin-users-modal admin-users-edit-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-users-modal-heading">
              <div>
                <span>ACCESS PERMISSIONS</span>
                <h2>Change member role</h2>
              </div>
              <button
                onClick={() => setEditingMember(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="admin-users-edit-content">
              <p>
                Update the sample role assigned to{' '}
                <strong>{editingMember.name}</strong>.
              </p>

              <label>
                Account role
                <div className="admin-users-role-select">
                  <select
                    value={editingMember.role}
                    onChange={(event) =>
                      setEditingMember({
                        ...editingMember,
                        role: event.target.value as 'User' | 'Admin',
                      })
                    }
                  >
                    <option value="User">User</option>
                    <option value="Admin">Admin</option>
                  </select>
                  <ChevronDown size={15} />
                </div>
              </label>

              <div className="admin-users-permission-note">
                <ShieldCheck size={18} />
                <span>
                  Administrator access may expose management features. In the
                  live application, this permission must be validated by the
                  backend.
                </span>
              </div>

              <div className="admin-users-modal-actions">
                <button
                  className="admin-role-cancel"
                  onClick={() => setEditingMember(null)}
                >
                  Cancel
                </button>
                <button
                  className="admin-primary-button"
                  onClick={saveMemberRole}
                >
                  <Check size={16} />
                  Save role
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {confirmAction && (
        <div
          className="admin-users-backdrop"
          onClick={() => setConfirmAction(null)}
        >
          <section
            className="admin-users-modal admin-users-confirm-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-users-modal-heading">
              <div>
                <span>CONFIRM ACTION</span>
                <h2>
                  {confirmAction.action === 'delete'
                    ? 'Delete member?'
                    : confirmAction.action === 'suspend'
                      ? 'Suspend account?'
                      : 'Activate account?'}
                </h2>
              </div>
              <button
                onClick={() => setConfirmAction(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="admin-users-confirm-content">
              <p>
                {confirmAction.action === 'delete'
                  ? `This will remove ${confirmAction.member.name} from the sample member list.`
                  : confirmAction.action === 'suspend'
                    ? `This will mark ${confirmAction.member.name}'s sample account as suspended.`
                    : `This will mark ${confirmAction.member.name}'s sample account as active.`}
              </p>

              <div className="admin-users-modal-actions">
                <button
                  className="admin-role-cancel"
                  onClick={() => setConfirmAction(null)}
                >
                  Cancel
                </button>
                <button
                  className={`admin-primary-button ${
                    confirmAction.action === 'delete'
                      ? 'admin-users-danger-button'
                      : ''
                  }`}
                  onClick={handleConfirmAction}
                >
                  <Check size={16} />
                  Confirm
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
