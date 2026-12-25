
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Eye,
  EyeOff,
  User,
  Lock,
  Trash2,
  CalendarDays,
  Sparkles
} from 'lucide-react';

import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { InputGroup } from '@astryxdesign/core/InputGroup';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Divider } from '@astryxdesign/core/Divider';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Tooltip } from '@astryxdesign/core/Tooltip';

import { useAuth } from '../contexts/AuthContext';
import {
  fetchProfile,
  updateProfile,
  changePassword,
  deleteAccount
} from '../api/userAPI';

import Avatar from '../components/Avatar';
import { AVATAR_PRESETS } from '../config/avatarPresets';
import PasswordStrength from '../components/PasswordStrength';
import { validatePassword } from '../utils/passwordStrength';

const GRADE_BADGE_VARIANT = {
  A: 'success',
  B: 'green',
  C: 'warning',
  D: 'orange',
  F: 'error'
};

/**
 * Formats a date-only YYYY-MM-DD value without browser timezone shifts.
 * Date-only values are calendar dates, not timestamps.
 */
function formatCalendarDate(dateString, options = {}) {
  if (typeof dateString !== 'string' || !dateString.trim()) {
    return '';
  }

  const date = new Date(`${dateString}T12:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString('en-PK', {
    ...options,
    timeZone: 'UTC'
  });
}

function LoadingProfile() {
  return (
    <div className="min-w-0 space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading profile…</span>

      <div className="space-y-2">
        <Skeleton width={90} height={14} radius={1} index={0} />
        <Skeleton width={200} height={32} radius={2} index={1} />
        <Skeleton width={260} height={16} radius={1} index={2} />
      </div>

      <Card padding={6}>
        <div className="flex min-w-0 items-center gap-4">
          <Skeleton width={64} height={64} radius="rounded" index={3} />

          <div className="min-w-0 space-y-2">
            <Skeleton width={160} height={20} radius={1} index={4} />
            <Skeleton width={220} height={14} radius={1} index={5} />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} padding={4}>
            <div className="space-y-2">
              <Skeleton width="60%" height={12} radius={1} index={6 + i} />
              <Skeleton width="40%" height={28} radius={2} index={7 + i} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function Profile() {
  const { logout, updateUser } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const [editForm, setEditForm] = useState({
    name: '',
    email: ''
  });

  const [editSaving, setEditSaving] = useState(false);

  const [passForm, setPassForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [passSaving, setPassSaving] = useState(false);

  const [passVisible, setPassVisible] = useState({
    current: false,
    new: false,
    confirm: false
  });

  const [deletePass, setDeletePass] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetchProfile();

        setProfile(res.data.user);
        setStats(res.data.stats);

        setEditForm({
          name: res.data.user.name,
          email: res.data.user.email
        });
      } catch {
        toast.error('Could not load profile.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const syncUser = (userPayload) => {
    setProfile((p) => ({ ...p, ...userPayload }));

    if (updateUser) {
      updateUser(userPayload);
    }
  };

  const handleAvatarSelect = async (avatarId) => {
    try {
      const res = await updateProfile({ avatar: avatarId });

      syncUser(res.data.user);

      toast.success(avatarId ? 'Avatar updated' : 'Avatar cleared');
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Could not update avatar'
      );
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();

    if (!editForm.name.trim()) {
      return toast.error('Name cannot be empty.');
    }

    setEditSaving(true);

    try {
      const res = await updateProfile(editForm);

      syncUser(res.data.user);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed.');
    } finally {
      setEditSaving(false);
    }
  };

  const handlePassSave = async (e) => {
    e.preventDefault();

    if (passForm.newPassword !== passForm.confirmPassword) {
      return toast.error('New passwords do not match.');
    }

    const policy = validatePassword(passForm.newPassword);

    if (!policy.ok) {
      return toast.error(policy.message);
    }

    setPassSaving(true);

    try {
      await changePassword({
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword
      });

      toast.success('Password changed successfully!');

      setPassForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Password change failed.'
      );
    } finally {
      setPassSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletePass) {
      return toast.error('Enter your password to confirm.');
    }

    setDeleteLoading(true);

    try {
      await deleteAccount({ password: deletePass });

      toast.success('Account deleted. Goodbye!');
      logout();
      navigate('/');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Deletion failed.');
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return <LoadingProfile />;
  }

  // createdAt is a timestamp, so retain normal timestamp formatting.
  const joinedDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-PK', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    : '—';

  const initials = profile?.name?.charAt(0)?.toUpperCase() || 'U';

  // bestDay is preferred; bestDate is retained as a fallback.
  const bestScoreDate = stats?.bestDay || stats?.bestDate;

  const bestScoreDateLabel = bestScoreDate
    ? formatCalendarDate(bestScoreDate, {
        month: 'short',
        day: 'numeric'
      })
    : '';

  return (
    <div className="min-w-0 w-full space-y-6">

      {/* Page Header */}
      <div className="min-w-0">
        <div className="mb-1 inline-flex items-center gap-2 text-[var(--color-brand-400)]">
          <User className="h-4 w-4 shrink-0" aria-hidden="true" />

          <span className="text-xs font-semibold uppercase tracking-wider">
            Profile
          </span>
        </div>

        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
          My Profile
        </h1>

        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Manage your account and view progress stats.
        </p>
      </div>

      {/* Profile Overview */}
      <Card padding={6}>
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 md:grid-cols-[auto_minmax(0,1fr)_auto]">

          {/* Avatar */}
          <div className="row-start-1 shrink-0 rounded-full border-2 border-[var(--color-brand-500)]/30 p-0.5">
            <Avatar
              avatar={profile?.avatar}
              name={profile?.name}
              size={64}
              isActive={
                Boolean(profile) &&
                profile.preferences?.activeStatusEnabled !== false
              }
            />
          </div>

          {/* User Information */}
          <div className="min-w-0 row-start-1">
            <p className="min-w-0 break-words text-lg font-semibold text-[var(--color-text)]">
              {profile?.name}
            </p>

            <p className="mt-1 min-w-0 break-all text-sm text-[var(--color-text-secondary)]">
              {profile?.email}
            </p>

            <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[var(--color-text-muted)]">
              <CalendarDays
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />

              <span>Member since {joinedDate}</span>
            </div>
          </div>

          {/* Membership Badge */}
          <div className="col-start-2 row-start-2 min-w-0 justify-self-start md:col-start-3 md:row-start-1 md:justify-self-end">
            <Badge
              variant="success"
              icon={
                <Sparkles
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                />
              }
              label="LifeTracker Member"
            />
          </div>
        </div>

        <Divider className="my-5" />

        {/* Avatar Selection */}
        <div className="min-w-0">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Choose avatar
          </p>

          <div className="flex flex-wrap gap-2">
            <Tooltip content="Use initials">
              <button
                type="button"
                aria-label="Use initials"
                aria-pressed={!profile?.avatar}
                onClick={() => handleAvatarSelect(null)}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
                  !profile?.avatar
                    ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-600)]/15 text-[var(--color-brand-400)] ring-2 ring-[var(--color-brand-500)]/25'
                    : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-brand-500)]'
                }`}
              >
                {initials}
              </button>
            </Tooltip>

            {AVATAR_PRESETS.map((p) => {
              const active = profile?.avatar === p.id;

              return (
                <Tooltip key={p.id} content={p.label}>
                  <button
                    type="button"
                    aria-label={`Select ${p.label} avatar`}
                    aria-pressed={active}
                    onClick={() => handleAvatarSelect(p.id)}
                    className={`shrink-0 rounded-full border p-0.5 transition ${
                      active
                        ? 'border-[var(--color-brand-500)] ring-2 ring-[var(--color-brand-500)]/40'
                        : 'border-[var(--color-border)] hover:border-[var(--color-brand-500)]'
                    }`}
                  >
                    <Avatar
                      avatar={p.id}
                      name={p.label}
                      size={40}
                    />
                  </button>
                </Tooltip>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Account Statistics */}
      {stats && (
        <section
          className="min-w-0"
          aria-labelledby="profile-stats-heading"
        >
          <h2
            id="profile-stats-heading"
            className="mb-3 text-sm font-semibold text-[var(--color-text)]"
          >
            Account Stats
          </h2>

          <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: 'Total Entries',
                value: stats.totalEntries,
                sub: 'days logged'
              },
              {
                label: 'Average Score',
                value: stats.avgScore,
                sub: 'out of 100'
              },
              {
                label: 'Current Streak',
                value: stats.overallStreak,
                sub: 'consecutive days'
              },
              {
                label: 'Best Score',
                value: stats.bestScore,
                sub: bestScoreDateLabel
              }
            ].map((s) => (
              <Card key={s.label} padding={4}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  {s.label}
                </p>

                <p className="mt-2 font-display text-2xl font-semibold text-[var(--color-text)]">
                  {s.value ?? '—'}
                </p>

                {s.sub && (
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    {s.sub}
                  </p>
                )}
              </Card>
            ))}
          </div>

          {stats.gradeCounts &&
            Object.keys(stats.gradeCounts).length > 0 && (
              <Card padding={4} className="mt-3">
                <p className="mb-3 text-sm font-medium text-[var(--color-text-secondary)]">
                  Grade Distribution
                </p>

                <div className="flex flex-wrap gap-2">
                  {['A', 'B', 'C', 'D', 'F'].map(
                    (g) =>
                      stats.gradeCounts[g] && (
                        <Badge
                          key={g}
                          variant={GRADE_BADGE_VARIANT[g] || 'neutral'}
                          label={`${g} × ${stats.gradeCounts[g]}`}
                        />
                      )
                  )}
                </div>
              </Card>
            )}
        </section>
      )}

      {/* Account Settings */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">

        {/* Edit Profile */}
        <Card padding={5}>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
              <User
                className="h-4 w-4 text-[var(--color-brand-400)]"
                aria-hidden="true"
              />
            </div>

            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Edit Profile
            </h2>
          </div>

          <Divider className="mb-5" />

          <form onSubmit={handleEditSave} className="min-w-0 space-y-4">
            <FormLayout defaultOptionality="required">
              <TextInput
                id="profile-name"
                htmlName="name"
                type="text"
                label="Full Name"
                isRequired
                size="lg"
                width="100%"
                value={editForm.name}
                onChange={(value) =>
                  setEditForm((p) => ({
                    ...p,
                    name: value.slice(0, 60)
                  }))
                }
              />

              <TextInput
                id="profile-email"
                htmlName="email"
                type="email"
                label="Email"
                isRequired
                size="lg"
                width="100%"
                value={editForm.email}
                onChange={(value) =>
                  setEditForm((p) => ({
                    ...p,
                    email: value
                  }))
                }
              />
            </FormLayout>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              width="100%"
              isLoading={editSaving}
              isDisabled={editSaving}
              label={editSaving ? 'Saving…' : 'Save Changes'}
            />
          </form>
        </Card>

        {/* Change Password */}
        <Card padding={5}>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-500)]/12">
              <Lock
                className="h-4 w-4 text-[var(--color-brand-400)]"
                aria-hidden="true"
              />
            </div>

            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              Change Password
            </h2>
          </div>

          <Divider className="mb-5" />

          <form onSubmit={handlePassSave} className="min-w-0 space-y-4">
            <FormLayout defaultOptionality="required">
              {[
                {
                  key: 'currentPassword',
                  label: 'Current Password',
                  vis: 'current'
                },
                {
                  key: 'newPassword',
                  label: 'New Password',
                  vis: 'new'
                },
                {
                  key: 'confirmPassword',
                  label: 'Confirm New Password',
                  vis: 'confirm'
                }
              ].map((f) => (
                <div key={f.key} className="min-w-0">
                  <InputGroup label={f.label} size="lg" isRequired>
                    <TextInput
                      id={`pass-${f.vis}`}
                      htmlName={f.key}
                      type={passVisible[f.vis] ? 'text' : 'password'}
                      label={f.label}
                      isLabelHidden
                      isRequired
                      size="lg"
                      width="100%"
                      value={passForm[f.key]}
                      onChange={(value) =>
                        setPassForm((p) => ({
                          ...p,
                          [f.key]: value
                        }))
                      }
                      placeholder={
                        f.key === 'newPassword'
                          ? 'Min 8 characters'
                          : '••••••••'
                      }
                      autoComplete={
                        f.key === 'currentPassword'
                          ? 'current-password'
                          : 'new-password'
                      }
                    />

                    <IconButton
                      icon={
                        passVisible[f.vis] ? (
                          <EyeOff
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        )
                      }
                      label={
                        passVisible[f.vis]
                          ? 'Hide password'
                          : 'Show password'
                      }
                      variant="ghost"
                      size="lg"
                      onClick={() =>
                        setPassVisible((p) => ({
                          ...p,
                          [f.vis]: !p[f.vis]
                        }))
                      }
                    />
                  </InputGroup>

                  {f.key === 'newPassword' && (
                    <PasswordStrength password={passForm.newPassword} />
                  )}
                </div>
              ))}
            </FormLayout>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              width="100%"
              isLoading={passSaving}
              isDisabled={passSaving}
              label={passSaving ? 'Saving…' : 'Update Password'}
            />
          </form>
        </Card>
      </div>

      {/* Danger Zone */}
      <Card padding={5}>
        <Banner
          status="error"
          collapsible={false}
          title="Danger Zone"
          description="Deleting your account permanently removes all entries, habits, and data. This cannot be undone."
        />

        <div className="mt-4 min-w-0">
          {!deleteConfirm ? (
            <Button
              variant="destructive"
              icon={
                <Trash2
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              }
              label="Delete Account"
              onClick={() => setDeleteConfirm(true)}
            />
          ) : (
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <TextInput
                  type="password"
                  label="Confirm password"
                  isLabelHidden
                  placeholder="Enter password to confirm"
                  size="lg"
                  width="100%"
                  value={deletePass}
                  onChange={(value) => setDeletePass(value)}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  size="lg"
                  isLoading={deleteLoading}
                  isDisabled={deleteLoading}
                  label={deleteLoading ? 'Deleting…' : 'Confirm Delete'}
                  onClick={handleDelete}
                />

                <Button
                  variant="secondary"
                  size="lg"
                  label="Cancel"
                  onClick={() => {
                    setDeleteConfirm(false);
                    setDeletePass('');
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
