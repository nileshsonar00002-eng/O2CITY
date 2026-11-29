import {
  Baby,
  CalendarDays,
  Check,
  HeartHandshake,
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  SENSITIVITY_LABELS,
  type O2AgeGroup,
  type O2FamilyMember,
  type O2Gender,
  type O2HealthSensitivity,
} from '../../../utils/o2Planner';

const AGE_CARDS: Array<{
  id: O2AgeGroup;
  label: string;
  range: string;
  icon: typeof Baby;
}> = [
  { id: 'child', label: 'Child', range: 'Below 18', icon: Baby },
  { id: 'adult', label: 'Adult', range: '18–59', icon: UserCheck },
  { id: 'senior', label: 'Senior', range: '60+', icon: HeartHandshake },
];

const SENSITIVITY_OPTIONS: Array<{ id: O2HealthSensitivity; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'asthma', label: 'Asthma / Breathing' },
  { id: 'allergies', label: 'Allergies / Sinus' },
  { id: 'heart', label: 'Heart / Sensitive' },
  { id: 'elderly_care', label: 'Elderly Care' },
];

const GENDER_OPTIONS: Array<{ id: O2Gender; label: string }> = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'prefer_not_to_say', label: 'Skip' },
];

function getAgeIcon(ageGroup: O2AgeGroup) {
  switch (ageGroup) {
    case 'child':
      return Baby;
    case 'senior':
      return HeartHandshake;
    default:
      return UserCheck;
  }
}

interface O2FamilyScreenProps {
  draftMembers: O2FamilyMember[];
  familySavedNotice: boolean;
  onChangeDraftMembers: (updater: (prev: O2FamilyMember[]) => O2FamilyMember[]) => void;
  onClearSavedNotice: () => void;
  onSaveFamily: () => void;
  onSaveAndViewPlan: () => void;
}

export function O2FamilyScreen({
  draftMembers,
  familySavedNotice,
  onChangeDraftMembers,
  onClearSavedNotice,
  onSaveFamily,
  onSaveAndViewPlan,
}: O2FamilyScreenProps) {
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberNameInput, setMemberNameInput] = useState('');
  const [memberAgeInput, setMemberAgeInput] = useState<O2AgeGroup>('adult');
  const [memberGenderInput, setMemberGenderInput] = useState<O2Gender>('prefer_not_to_say');
  const [memberSensitivityInput, setMemberSensitivityInput] =
    useState<O2HealthSensitivity>('none');

  const openAddMemberForm = () => {
    setEditingMemberId(null);
    setMemberNameInput('');
    setMemberAgeInput('adult');
    setMemberGenderInput('prefer_not_to_say');
    setMemberSensitivityInput('none');
    setMemberFormOpen(true);
    onClearSavedNotice();
  };

  const openEditMemberForm = (member: O2FamilyMember) => {
    setEditingMemberId(member.id);
    setMemberNameInput(member.name);
    setMemberAgeInput(member.ageGroup);
    setMemberGenderInput(member.gender ?? 'prefer_not_to_say');
    setMemberSensitivityInput(member.sensitivity ?? 'none');
    setMemberFormOpen(true);
    onClearSavedNotice();
  };

  const handleSaveMemberForm = (e: FormEvent) => {
    e.preventDefault();
    const defaultLabel =
      memberAgeInput === 'child'
        ? 'Child Member'
        : memberAgeInput === 'senior'
          ? 'Senior Member'
          : 'Adult Member';
    const cleanName = memberNameInput.trim().slice(0, 32) || defaultLabel;

    if (editingMemberId) {
      onChangeDraftMembers((prev) =>
        prev.map((m) =>
          m.id === editingMemberId
            ? {
                ...m,
                name: cleanName,
                ageGroup: memberAgeInput,
                gender: memberGenderInput,
                sensitivity: memberSensitivityInput,
              }
            : m
        )
      );
    } else {
      const nextMember: O2FamilyMember = {
        id: `m-${Date.now()}`,
        name: cleanName,
        ageGroup: memberAgeInput,
        gender: memberGenderInput,
        sensitivity: memberSensitivityInput,
      };
      onChangeDraftMembers((prev) => [...prev, nextMember]);
    }
    setMemberFormOpen(false);
    setEditingMemberId(null);
  };

  const handleRemoveDraftMember = (id: string) => {
    onChangeDraftMembers((prev) => (prev.length <= 1 ? prev : prev.filter((m) => m.id !== id)));
    onClearSavedNotice();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
            Family Profiles ({draftMembers.length})
          </p>
          <p className="text-xs text-slate-400">
            Manage household members for personalized air guidance.
          </p>
        </div>
        {!memberFormOpen && (
          <button
            type="button"
            onClick={openAddMemberForm}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/15 px-3 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-400/25"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Member</span>
          </button>
        )}
      </div>

      {memberFormOpen && (
        <form
          onSubmit={handleSaveMemberForm}
          className="space-y-3.5 rounded-2xl border border-cyan-400/35 bg-white/[0.06] p-4 backdrop-blur-md"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-white">
              {editingMemberId ? 'Edit Family Member' : 'Add Family Member'}
            </p>
            <button
              type="button"
              onClick={() => setMemberFormOpen(false)}
              className="text-[11px] font-semibold text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <div>
            <label
              htmlFor="o2-member-name"
              className="block text-[10px] font-bold tracking-wider text-cyan-300 uppercase"
            >
              Name / Label
            </label>
            <input
              id="o2-member-name"
              type="text"
              value={memberNameInput}
              onChange={(e) => setMemberNameInput(e.target.value)}
              placeholder="e.g. Aarav, Mom, Dada"
              maxLength={32}
              className="mt-1.5 min-h-10 w-full rounded-xl border border-white/15 bg-[#040d1a]/80 px-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <p className="text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              Age Group
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {AGE_CARDS.map((card) => {
                const Icon = card.icon;
                const active = memberAgeInput === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMemberAgeInput(card.id)}
                    className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition-all ${
                      active
                        ? 'border-cyan-400 bg-cyan-400/15 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span className="mt-1 text-[11px] font-bold">{card.label}</span>
                    <span className="text-[9px] text-slate-400">{card.range}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              Gender (Optional)
            </span>
            <div className="flex gap-1.5">
              {GENDER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMemberGenderInput(opt.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    memberGenderInput === opt.id
                      ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              Health Sensitivity (Optional)
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SENSITIVITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMemberSensitivityInput(opt.id)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    memberSensitivityInput === opt.id
                      ? 'border-teal-300 bg-teal-400/20 text-teal-200'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{editingMemberId ? 'Update Member' : 'Add to Family'}</span>
          </button>
        </form>
      )}

      <div className="space-y-2.5">
        {draftMembers.map((member) => {
          const MemberIcon = getAgeIcon(member.ageGroup);
          const ageLabel =
            member.ageGroup === 'child'
              ? 'Child'
              : member.ageGroup === 'senior'
                ? 'Senior'
                : 'Adult';
          const sensitivityLabel =
            member.sensitivity && member.sensitivity !== 'none'
              ? SENSITIVITY_LABELS[member.sensitivity]
              : null;
          const genderLabel =
            member.gender === 'female'
              ? 'Female'
              : member.gender === 'male'
                ? 'Male'
                : null;

          return (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-md"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
                  <MemberIcon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{member.name}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                      {ageLabel}
                    </span>
                    {genderLabel && (
                      <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300">
                        {genderLabel}
                      </span>
                    )}
                    {sensitivityLabel && (
                      <span className="rounded-md border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                        {sensitivityLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditMemberForm(member)}
                  aria-label={`Edit ${member.name}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-200 hover:border-cyan-400/40 hover:text-cyan-200"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={draftMembers.length <= 1}
                  onClick={() => handleRemoveDraftMember(member.id)}
                  aria-label={`Remove ${member.name}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 hover:border-rose-400/40 hover:text-rose-300 disabled:opacity-35"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {familySavedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Family profiles saved! Your Daily Plan is now updated.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onSaveFamily}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-105"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>Save Family</span>
        </button>

        <button
          type="button"
          onClick={onSaveAndViewPlan}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-cyan-400/35 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-cyan-100 hover:bg-white/10"
        >
          <CalendarDays className="h-4 w-4 text-cyan-300" aria-hidden="true" />
          <span>View My Plan</span>
        </button>
      </div>
    </div>
  );
}
