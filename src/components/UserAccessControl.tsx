import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Edit3,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  PERMISSION_DEFINITIONS,
  type PermissionKey,
  type UserPermissionOverrides,
} from '../rbac/permissions';
import {
  rbacApi,
  type AuditLogRecord,
  type RbacRoleRecord,
  type RbacUserRecord,
} from '../utils/apiClient';

type SubTab = 'users' | 'roles' | 'audit';

export const UserAccessControl: React.FC = () => {
  const { user: currentUser, getIdToken, refreshUserProfile } = useAuth();

  const [subTab, setSubTab] = useState<SubTab>('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [users, setUsers] = useState<RbacUserRecord[]>([]);
  const [roles, setRoles] = useState<RbacRoleRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Selected role in Role Matrix
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [draftRolePerms, setDraftRolePerms] = useState<PermissionKey[]>([]);
  const [draftRoleDescription, setDraftRoleDescription] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  // Add/Edit User Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<RbacUserRecord | null>(null);
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formAuthProvider, setFormAuthProvider] = useState<'both' | 'local' | 'google'>('both');
  const [formRoleId, setFormRoleId] = useState<number>(0);
  const [formIsActive, setFormIsActive] = useState(true);
  const [submittingUser, setSubmittingUser] = useState(false);

  // Password Reset Modal
  const [resetModalUser, setResetModalUser] = useState<RbacUserRecord | null>(null);
  const [resetUsername, setResetUsername] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [submittingReset, setSubmittingReset] = useState(false);

  // Per-User Custom Permission Overrides Modal
  const [overrideModalUser, setOverrideModalUser] = useState<RbacUserRecord | null>(null);
  const [draftOverrides, setDraftOverrides] = useState<UserPermissionOverrides>({});
  const [savingOverrides, setSavingOverrides] = useState(false);

  // Create Role Modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDescription, setNewRoleDescription] = useState('');
  const [newRolePerms, setNewRolePerms] = useState<PermissionKey[]>(['dashboard.view']);
  const [submittingNewRole, setSubmittingNewRole] = useState(false);

  // Delete Confirm Modal
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<RbacUserRecord | null>(null);
  const [deleteConfirmRole, setDeleteConfirmRole] = useState<RbacRoleRecord | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Authentication session missing.');
      const data = await rbacApi.getOverview(token);
      setUsers(data.users);
      setRoles(data.roles);
      setAuditLogs(data.auditLogs);

      if (data.roles.length > 0) {
        setSelectedRoleId((prev) => {
          const found = prev ? data.roles.find((r) => r.id === prev) : undefined;
          return found ? found.id : data.roles[0].id;
        });
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to load RBAC management data.'
      );
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0] || null,
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (selectedRole) {
      setDraftRolePerms([...selectedRole.permissions]);
      setDraftRoleDescription(selectedRole.description);
    }
  }, [selectedRole]);

  const permissionsByModule = useMemo(() => {
    const groups = new Map<string, (typeof PERMISSION_DEFINITIONS)[number][]>();
    for (const def of PERMISSION_DEFINITIONS) {
      const list = groups.get(def.module) || [];
      list.push(def);
      groups.set(def.module, list);
    }
    return Array.from(groups.entries());
  }, []);

  const pendingResets = useMemo(
    () => users.filter((u) => Boolean(u.resetRequestedAt)),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.roleName.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter]);

  const openAddUserModal = () => {
    setEditingUser(null);
    setFormDisplayName('');
    setFormUsername('');
    setFormEmail('');
    setFormPassword('');
    setFormAuthProvider('both');
    setFormRoleId(
      roles.find((r) => r.slug === 'accountant')?.id || roles[0]?.id || 0
    );
    setFormIsActive(true);
    setError(null);
    setUserModalOpen(true);
  };

  const openEditUserModal = (u: RbacUserRecord) => {
    setEditingUser(u);
    setFormDisplayName(u.displayName || '');
    setFormUsername(u.username || '');
    setFormEmail(u.email);
    setFormPassword('');
    setFormAuthProvider(
      u.authProvider === 'local' || u.authProvider === 'google' || u.authProvider === 'both'
        ? u.authProvider
        : 'both'
    );
    setFormRoleId(u.roleId || roles[0]?.id || 0);
    setFormIsActive(u.isActive);
    setError(null);
    setUserModalOpen(true);
  };

  const handleSaveUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittingUser(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session unavailable.');

      if (editingUser) {
        await rbacApi.updateUser(token, editingUser.id, {
          displayName: formDisplayName.trim(),
          username: formUsername.trim() ? formUsername.trim() : null,
          email: formEmail.trim(),
          authProvider: formAuthProvider,
          roleId: formRoleId,
          isActive: formIsActive,
        });
        showNotice(`Updated access for ${formDisplayName || formEmail}`);
      } else {
        await rbacApi.createUser(token, {
          displayName: formDisplayName.trim(),
          username: formUsername.trim() || undefined,
          email: formEmail.trim(),
          password: formPassword || undefined,
          authProvider: formAuthProvider,
          roleId: formRoleId,
          isActive: formIsActive,
        });
        showNotice(`Created user account for ${formDisplayName || formEmail}`);
      }

      setUserModalOpen(false);
      await loadOverview();
      await refreshUserProfile();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to save user.'
      );
    } finally {
      setSubmittingUser(false);
    }
  };

  const handleQuickRoleChange = async (u: RbacUserRecord, nextRoleId: number) => {
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await rbacApi.updateUser(token, u.id, { roleId: nextRoleId });
      showNotice(`Role updated for ${u.displayName || u.email}`);
      await loadOverview();
      await refreshUserProfile();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to update role.'
      );
    }
  };

  const handleToggleActive = async (u: RbacUserRecord) => {
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await rbacApi.updateUser(token, u.id, { isActive: !u.isActive });
      showNotice(
        `${u.displayName || u.email} is now ${!u.isActive ? 'Active' : 'Suspended'}`
      );
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to change status.'
      );
    }
  };

  const openResetPasswordModal = (u: RbacUserRecord) => {
    setResetModalUser(u);
    setResetUsername(u.username || u.email.split('@')[0]);
    setResetNewPassword('');
    setError(null);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalUser) return;
    setError(null);
    setSubmittingReset(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session unavailable.');
      await rbacApi.resetUserPassword(token, resetModalUser.id, {
        newPassword: resetNewPassword,
        username: resetUsername.trim() || undefined,
      });
      showNotice(`Password updated for ${resetModalUser.displayName || resetModalUser.email}`);
      setResetModalUser(null);
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to reset password.'
      );
    } finally {
      setSubmittingReset(false);
    }
  };

  const openOverridesModal = (u: RbacUserRecord) => {
    setOverrideModalUser(u);
    setDraftOverrides({
      allow: [...(u.customPermissions.allow || [])],
      deny: [...(u.customPermissions.deny || [])],
    });
    setError(null);
  };

  const setOverrideState = (
    key: PermissionKey,
    mode: 'default' | 'allow' | 'deny'
  ) => {
    setDraftOverrides((prev) => {
      const nextAllow = (prev.allow || []).filter((k) => k !== key);
      const nextDeny = (prev.deny || []).filter((k) => k !== key);
      if (mode === 'allow') nextAllow.push(key);
      if (mode === 'deny') nextDeny.push(key);
      return { allow: nextAllow, deny: nextDeny };
    });
  };

  const handleSaveOverrides = async () => {
    if (!overrideModalUser) return;
    setSavingOverrides(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session unavailable.');
      await rbacApi.updateUser(token, overrideModalUser.id, {
        customPermissions: draftOverrides,
      });
      showNotice(
        `Custom permission overrides saved for ${overrideModalUser.displayName || overrideModalUser.email}`
      );
      setOverrideModalUser(null);
      await loadOverview();
      await refreshUserProfile();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to save user overrides.'
      );
    } finally {
      setSavingOverrides(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteConfirmUser) return;
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await rbacApi.deleteUser(token, deleteConfirmUser.id);
      showNotice(`Removed user ${deleteConfirmUser.displayName || deleteConfirmUser.email}`);
      setDeleteConfirmUser(null);
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to delete user.'
      );
      setDeleteConfirmUser(null);
    }
  };

  const toggleDraftRolePermission = (key: PermissionKey) => {
    if (selectedRole?.slug === 'super_admin' && key === 'rbac.manage') return;
    setDraftRolePerms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSaveRoleMatrix = async () => {
    if (!selectedRole) return;
    setSavingRole(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session unavailable.');
      await rbacApi.updateRole(token, selectedRole.id, {
        description: draftRoleDescription,
        permissions: draftRolePerms,
      });
      showNotice(`Saved permissions for role "${selectedRole.name}"`);
      await loadOverview();
      await refreshUserProfile();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to save role.'
      );
    } finally {
      setSavingRole(false);
    }
  };

  const handleCreateRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingNewRole(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Session unavailable.');
      await rbacApi.createRole(token, {
        name: newRoleName.trim(),
        description: newRoleDescription.trim(),
        permissions: newRolePerms,
      });
      showNotice(`Created custom role "${newRoleName.trim()}"`);
      setRoleModalOpen(false);
      setNewRoleName('');
      setNewRoleDescription('');
      setNewRolePerms(['dashboard.view']);
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to create role.'
      );
    } finally {
      setSubmittingNewRole(false);
    }
  };

  const handleConfirmDeleteRole = async () => {
    if (!deleteConfirmRole) return;
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      await rbacApi.deleteRole(token, deleteConfirmRole.id);
      showNotice(`Deleted role "${deleteConfirmRole.name}"`);
      setDeleteConfirmRole(null);
      await loadOverview();
    } catch (err) {
      setError(
        err instanceof Error && err.message ? err.message : 'Unable to delete role.'
      );
      setDeleteConfirmRole(null);
    }
  };

  const roleHasUnsavedChanges = useMemo(() => {
    if (!selectedRole) return false;
    if (draftRoleDescription !== selectedRole.description) return true;
    if (draftRolePerms.length !== selectedRole.permissions.length) return true;
    const set = new Set(selectedRole.permissions);
    return draftRolePerms.some((k) => !set.has(k));
  }, [selectedRole, draftRolePerms, draftRoleDescription]);

  const overrideBaseRolePerms = useMemo(() => {
    if (!overrideModalUser) return new Set<PermissionKey>();
    const r = roles.find(
      (role) => role.id === overrideModalUser.roleId || role.slug === overrideModalUser.role
    );
    return new Set<PermissionKey>(r?.permissions || []);
  }, [overrideModalUser, roles]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
              User Access &amp; RBAC Control
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Manage workspace users, role permissions, login credentials, password reset requests, and security logs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {subTab === 'roles' ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setRoleModalOpen(true);
              }}
              className="h-9 inline-flex items-center gap-1.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>Create Custom Role</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openAddUserModal}
              className="h-9 inline-flex items-center gap-1.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add User</span>
            </button>
          )}
        </div>
      </div>

      {/* Notices & Errors */}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Workspace Users</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {users.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {users.filter((u) => u.isActive).length} active accounts
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Access Roles</span>
            <Shield className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {roles.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {roles.filter((r) => !r.isSystem).length} custom roles defined
          </div>
        </div>

        <div
          className={`rounded-xl border p-4 shadow-2xs ${
            pendingResets.length > 0
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-white border-slate-200/90'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Reset Requests</span>
            <KeyRound
              className={`w-4 h-4 ${
                pendingResets.length > 0 ? 'text-amber-600' : 'text-slate-400'
              }`}
            />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {pendingResets.length}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {pendingResets.length > 0
              ? 'Action needed in Reset Queue'
              : 'No pending password resets'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <span>Audit Events</span>
            <ShieldAlert className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {auditLogs.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Recent access changes logged</div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="border-b border-slate-200 px-4 pt-3 flex flex-wrap gap-2 bg-slate-50/60">
          {(
            [
              { id: 'users', label: `Users & Access (${users.length})` },
              { id: 'roles', label: `Roles & Permission Matrix (${roles.length})` },
              {
                id: 'audit',
                label:
                  pendingResets.length > 0
                    ? `Reset Queue (${pendingResets.length}) & Audit Log`
                    : 'Reset Queue & Audit Log',
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition cursor-pointer whitespace-nowrap ${
                subTab === t.id
                  ? 'border-emerald-600 text-emerald-700 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Loading user access &amp; RBAC configuration...</span>
          </div>
        ) : (
          <>
            {/* TAB 1: USERS DIRECTORY */}
            {subTab === 'users' && (
              <div>
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by name, username, email..."
                      className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="all">All Roles</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.slug}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4">User / Account</th>
                        <th className="py-3 px-4">Login Methods</th>
                        <th className="py-3 px-4">Role Assignment</th>
                        <th className="py-3 px-4">Permissions</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Access Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80">
                      {filteredUsers.map((u) => {
                        const isSelf = currentUser?.id === u.id;
                        const overrideCount =
                          (u.customPermissions.allow?.length || 0) +
                          (u.customPermissions.deny?.length || 0);
                        return (
                          <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                {u.photoUrl ? (
                                  <img
                                    src={u.photoUrl}
                                    alt={u.displayName || u.email}
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                    {(u.displayName || u.username || u.email)
                                      .charAt(0)
                                      .toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                    <span className="truncate">
                                      {u.displayName || u.username || 'Unnamed User'}
                                    </span>
                                    {isSelf && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                        You
                                      </span>
                                    )}
                                    {u.resetRequestedAt && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                        Reset Requested
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-slate-500 truncate">
                                    {u.username ? `@${u.username} · ` : ''}
                                    {u.email}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 text-slate-700">
                              <div className="font-medium">
                                {u.authProvider === 'both'
                                  ? 'Username & Gmail'
                                  : u.authProvider === 'local'
                                    ? 'Username & Password'
                                    : 'Gmail Sign-In'}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {u.hasPassword ? 'Password set' : 'No local password'}
                              </div>
                            </td>

                            <td className="py-3 px-4">
                              <select
                                aria-label={`Role for ${u.email}`}
                                value={u.roleId ?? ''}
                                onChange={(e) =>
                                  void handleQuickRoleChange(u, Number(e.target.value))
                                }
                                className="h-8 px-2.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
                              >
                                {roles.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="py-3 px-4">
                              <div className="text-slate-800 font-semibold tabular-nums">
                                {u.effectivePermissions.length} / {PERMISSION_DEFINITIONS.length}
                              </div>
                              {overrideCount > 0 && (
                                <div className="text-[11px] text-indigo-700 font-medium">
                                  {overrideCount} user override{overrideCount > 1 ? 's' : ''}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4">
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => void handleToggleActive(u)}
                                title={
                                  isSelf
                                    ? 'Cannot suspend your own account'
                                    : u.isActive
                                      ? 'Click to suspend user'
                                      : 'Click to activate user'
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                                  u.isActive
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                                    : 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100'
                                }`}
                              >
                                {u.isActive ? (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>Active</span>
                                  </>
                                ) : (
                                  <>
                                    <UserX className="w-3.5 h-3.5" />
                                    <span>Suspended</span>
                                  </>
                                )}
                              </button>
                            </td>

                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openOverridesModal(u)}
                                  title="Fine-grained permission overrides"
                                  className="px-2.5 py-1.5 border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition"
                                >
                                  <Sliders className="w-3.5 h-3.5" />
                                  <span>Permissions</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openResetPasswordModal(u)}
                                  title="Set or reset password"
                                  className={`px-2.5 py-1.5 border rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                                    u.resetRequestedAt
                                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                      : 'border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800'
                                  }`}
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>Password</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditUserModal(u)}
                                  title="Edit user details"
                                  className="p-1.5 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-lg cursor-pointer transition"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isSelf}
                                  onClick={() => setDeleteConfirmUser(u)}
                                  title={isSelf ? 'Cannot delete active session user' : 'Delete user'}
                                  className="p-1.5 border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-500 hover:text-rose-700 rounded-lg cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-500">
                            No users match your search filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: ROLES & PERMISSION MATRIX */}
            {subTab === 'roles' && (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Role List Sidebar */}
                <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 space-y-2.5 bg-slate-50/40">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                    Defined Workspace Roles
                  </div>
                  {roles.map((r) => {
                    const selected = selectedRole?.id === r.id;
                    return (
                      <div
                        key={r.id}
                        onClick={() => setSelectedRoleId(r.id)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition ${
                          selected
                            ? 'bg-emerald-50/80 border-emerald-300 shadow-2xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{r.name}</span>
                              {r.isSystem && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 font-semibold">
                                  System
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                              {r.description || 'Custom RBAC role'}
                            </p>
                          </div>
                          {!r.isSystem && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteConfirmRole(r);
                              }}
                              title="Delete custom role"
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{r.permissions.length} permissions</span>
                          <span>{r.userCount} assigned</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Permission Matrix Panel */}
                <div className="lg:col-span-8 p-5 space-y-5">
                  {selectedRole && (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            {selectedRole.name} — Module Permissions
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {draftRolePerms.length} of {PERMISSION_DEFINITIONS.length} capabilities enabled
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveRoleMatrix}
                          disabled={savingRole || !roleHasUnsavedChanges}
                          className="h-9 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                        >
                          {savingRole ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Saving...</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Save Role Permissions</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="space-y-5">
                        {permissionsByModule.map(([moduleName, perms]) => (
                          <div
                            key={moduleName}
                            className="border border-slate-200 rounded-xl overflow-hidden"
                          >
                            <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                              {moduleName}
                            </div>
                            <div className="divide-y divide-slate-100">
                              {perms.map((p) => {
                                const enabled = draftRolePerms.includes(p.key);
                                const locked =
                                  selectedRole.slug === 'super_admin' &&
                                  p.key === 'rbac.manage';
                                return (
                                  <label
                                    key={p.key}
                                    className={`flex items-start gap-3 px-4 py-2.5 text-xs ${
                                      locked
                                        ? 'opacity-70 cursor-not-allowed'
                                        : 'hover:bg-slate-50/70 cursor-pointer'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={enabled}
                                      disabled={locked}
                                      onChange={() => toggleDraftRolePermission(p.key)}
                                      className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <div className="font-semibold text-slate-900">
                                        {p.label}
                                      </div>
                                      <div className="text-[11px] text-slate-500">
                                        {p.description}
                                      </div>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: PASSWORD RESET QUEUE & AUDIT LOG */}
            {subTab === 'audit' && (
              <div className="p-5 space-y-6">
                {/* Pending Password Reset Queue */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-amber-600" />
                    <span>Pending Password Reset Requests ({pendingResets.length})</span>
                  </h3>
                  {pendingResets.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs text-slate-500">
                      No pending password reset requests from users.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {pendingResets.map((u) => (
                        <div
                          key={u.id}
                          className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-xs font-bold text-slate-900">
                              {u.displayName || u.username || u.email}
                            </div>
                            <div className="text-[11px] text-slate-600 truncate">
                              {u.username ? `@${u.username} · ` : ''}
                              {u.email}
                            </div>
                            {u.resetRequestNote && (
                              <p className="text-[11px] text-amber-900 bg-white/80 rounded-lg px-2.5 py-1.5 border border-amber-200/70 mt-1">
                                &ldquo;{u.resetRequestNote}&rdquo;
                              </p>
                            )}
                            <div className="text-[10px] text-slate-500">
                              Requested:{' '}
                              {u.resetRequestedAt
                                ? new Date(u.resetRequestedAt).toLocaleString()
                                : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openResetPasswordModal(u)}
                            className="shrink-0 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition"
                          >
                            Set Password
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Audit Log Table */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-indigo-600" />
                    <span>Security &amp; Access Audit Trail</span>
                  </h3>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-200">
                          <th className="py-2.5 px-4">Timestamp</th>
                          <th className="py-2.5 px-4">Actor</th>
                          <th className="py-2.5 px-4">Action</th>
                          <th className="py-2.5 px-4">Target</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-900">
                              {log.actorName}
                            </td>
                            <td className="py-2.5 px-4">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]">
                                {log.action}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">
                              {log.targetSummary}
                            </td>
                          </tr>
                        ))}
                        {auditLogs.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-500">
                              No security events recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ADD / EDIT USER MODAL */}
      {userModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingUser ? 'Edit User Account' : 'Add Workspace User'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formDisplayName}
                    onChange={(e) => setFormDisplayName(e.target.value)}
                    placeholder="e.g. Rahim Uddin"
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email / Gmail *
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="rahim@gmail.com"
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Login Authentication
                  </label>
                  <select
                    value={formAuthProvider}
                    onChange={(e) =>
                      setFormAuthProvider(e.target.value as 'both' | 'local' | 'google')
                    }
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="both">Username/Password &amp; Gmail</option>
                    <option value="local">Username &amp; Password Only</option>
                    <option value="google">Gmail Sign-In Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Role *
                  </label>
                  <select
                    value={formRoleId}
                    onChange={(e) => setFormRoleId(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formAuthProvider !== 'google' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Username *
                    </label>
                    <input
                      type="text"
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value)}
                      placeholder="e.g. rahim.acc"
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                  {!editingUser && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Initial Password *
                      </label>
                      <input
                        type="password"
                        value={formPassword}
                        onChange={(e) => setFormPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>Account is active and permitted to sign in</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingUser}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {submittingUser && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingUser ? 'Save Changes' : 'Create User'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PASSWORD RESET MODAL */}
      {resetModalUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Set / Reset User Password
              </h3>
              <button
                type="button"
                onClick={() => setResetModalUser(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Setting a new password for{' '}
              <strong className="text-slate-900">
                {resetModalUser.displayName || resetModalUser.email}
              </strong>{' '}
              clears any pending reset request and enables Username &amp; Password login.
            </p>
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={resetUsername}
                  onChange={(e) => setResetUsername(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetModalUser(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReset}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {submittingReset && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PER-USER PERMISSION OVERRIDES MODAL */}
      {overrideModalUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  User Permission Overrides —{' '}
                  {overrideModalUser.displayName || overrideModalUser.email}
                </h3>
                <p className="text-xs text-slate-500">
                  Base Role: <strong>{overrideModalUser.roleName}</strong>. Grant or deny specific permissions for this user.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverrideModalUser(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {permissionsByModule.map(([modName, perms]) => (
                <div key={modName} className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {modName}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {perms.map((p) => {
                      const inRole = overrideBaseRolePerms.has(p.key);
                      const isAllow = (draftOverrides.allow || []).includes(p.key);
                      const isDeny = (draftOverrides.deny || []).includes(p.key);
                      const currentMode: 'default' | 'allow' | 'deny' = isAllow
                        ? 'allow'
                        : isDeny
                          ? 'deny'
                          : 'default';

                      return (
                        <div
                          key={p.key}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900">{p.label}</div>
                            <div className="text-[11px] text-slate-500">
                              Role default: {inRole ? 'Allowed' : 'Not granted'}
                            </div>
                          </div>
                          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-[11px] font-semibold shrink-0">
                            {(['default', 'allow', 'deny'] as const).map((mode) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => setOverrideState(p.key, mode)}
                                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                                  currentMode === mode
                                    ? mode === 'allow'
                                      ? 'bg-emerald-600 text-white'
                                      : mode === 'deny'
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-white text-slate-900 shadow-2xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {mode === 'default'
                                  ? 'Role'
                                  : mode === 'allow'
                                    ? 'Allow'
                                    : 'Deny'}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setOverrideModalUser(null)}
                className="px-4 py-2 border border-slate-300 bg-white text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveOverrides()}
                disabled={savingOverrides}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {savingOverrides && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Overrides</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE CUSTOM ROLE MODAL */}
      {roleModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Create Custom Role</h3>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateRoleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role Name *
                </label>
                <input
                  type="text"
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. Junior Accounts Assistant"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={newRoleDescription}
                  onChange={(e) => setNewRoleDescription(e.target.value)}
                  placeholder="Describe permitted accounting duties"
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Permissions ({newRolePerms.length} selected)
                </div>
                <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {PERMISSION_DEFINITIONS.map((p) => (
                    <label
                      key={p.key}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={newRolePerms.includes(p.key)}
                        onChange={() =>
                          setNewRolePerms((prev) =>
                            prev.includes(p.key)
                              ? prev.filter((k) => k !== p.key)
                              : [...prev, p.key]
                          )
                        }
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span className="font-medium text-slate-800">{p.label}</span>
                      <span className="text-[11px] text-slate-400 ml-auto">{p.module}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingNewRole}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {submittingNewRole && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Create Role</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE USER CONFIRM */}
      {deleteConfirmUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-rose-700">Remove Workspace User</h3>
            <p className="text-xs text-slate-600">
              Remove{' '}
              <strong className="text-slate-900">
                {deleteConfirmUser.displayName || deleteConfirmUser.email}
              </strong>{' '}
              from this workspace? They will immediately lose all access to FinTrix BD.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmUser(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteUser()}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Confirm Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ROLE CONFIRM */}
      {deleteConfirmRole && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-rose-700">Delete Custom Role</h3>
            <p className="text-xs text-slate-600">
              Delete role <strong className="text-slate-900">{deleteConfirmRole.name}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmRole(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteRole()}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
