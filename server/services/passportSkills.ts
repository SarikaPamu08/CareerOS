// Builds the 3 Career Passport skill proof groups and flags claimed-without-proof mismatches.
import type {
  PassportSkillEntry,
  ProofSkillStatus,
  PublicCareerPassport,
  StudentProfile,
} from "../../shared/types.js";
import { normalizeText } from "./mathUtils.js";
import type { PassportSubmissionInput } from "./passport.js";

export function buildPassportSkillGroupsAndMismatches(params: {
  student: StudentProfile;
  acceptedSubmissions: PassportSubmissionInput[];
  roadmapClaimedSkills: string[];
  coreSkills: string[];
}): {
  skillGroups: PublicCareerPassport["skillGroups"];
  mismatches: string[];
  verifiedOrBackedNames: string[];
} {
  const { student, acceptedSubmissions, roadmapClaimedSkills, coreSkills } =
    params;

  const rank: Record<ProofSkillStatus, number> = {
    claimed: 1,
    "artifact-backed": 2,
    "evidence-verified": 3,
  };
  const skillMap = new Map<
    string,
    { displayName: string; status: ProofSkillStatus; evidenceNote: string }
  >();

  const addClaimed = (skillName: string, note: string) => {
    const key = normalizeText(skillName);
    if (!skillMap.has(key)) {
      skillMap.set(key, {
        displayName: skillName,
        status: "claimed",
        evidenceNote: note,
      });
    }
  };

  for (const s of student.skills) {
    addClaimed(
      s.name,
      `Self-reported on profile (${s.level ?? "basic"}), awaiting Proof Challenge evidence.`
    );
  }
  for (const s of roadmapClaimedSkills) {
    addClaimed(
      s,
      "Claimed when skipping roadmap prerequisites — no submitted evidence yet."
    );
  }
  for (const s of coreSkills) {
    addClaimed(s, "Target path skill with no accepted Proof Challenge yet.");
  }

  for (const sub of acceptedSubmissions) {
    for (const outcome of sub.skillStatuses) {
      const key = normalizeText(outcome.skill);
      const existing = skillMap.get(key);
      if (!existing || rank[outcome.status] > rank[existing.status]) {
        skillMap.set(key, {
          displayName: existing?.displayName ?? outcome.skill,
          status: outcome.status,
          evidenceNote: `${sub.challengeTitle}: ${outcome.reason}`,
        });
      }
    }
  }

  const claimed: PassportSkillEntry[] = [];
  const artifactBacked: PassportSkillEntry[] = [];
  const evidenceVerified: PassportSkillEntry[] = [];

  for (const entry of skillMap.values()) {
    const item = { skill: entry.displayName, evidenceNote: entry.evidenceNote };
    if (entry.status === "evidence-verified") evidenceVerified.push(item);
    else if (entry.status === "artifact-backed") artifactBacked.push(item);
    else claimed.push(item);
  }

  const mismatches: string[] = [];
  const selfClaimedWithoutProof = student.skills
    .map((s) => s.name)
    .filter((name) => {
      const entry = skillMap.get(normalizeText(name));
      return !entry || entry.status === "claimed";
    });
  if (selfClaimedWithoutProof.length > 0) {
    mismatches.push(
      `Claimed on profile without submitted artifact proof yet: ${selfClaimedWithoutProof.join(", ")}.`
    );
  }

  const skippedWithoutProof = roadmapClaimedSkills.filter((name) => {
    const entry = skillMap.get(normalizeText(name));
    return !entry || entry.status === "claimed";
  });
  if (skippedWithoutProof.length > 0) {
    mismatches.push(
      `Skipped roadmap prerequisites without submitted proof yet: ${skippedWithoutProof.join(", ")}.`
    );
  }

  return {
    skillGroups: {
      claimed: {
        explanation:
          "Skills claimed on the student profile or skipped in the roadmap without submitted artifact proof yet.",
        skills: claimed,
      },
      artifactBacked: {
        explanation:
          "Skills demonstrated in at least one accepted Proof Challenge submission (score >= 40 with valid evidence).",
        skills: artifactBacked,
      },
      evidenceVerified: {
        explanation:
          "Skills verified by achieving >= 75 overall AND >= 70% on every mapped rubric criterion.",
        skills: evidenceVerified,
      },
    },
    mismatches,
    verifiedOrBackedNames: [
      ...evidenceVerified.map((s) => s.skill),
      ...artifactBacked.map((s) => s.skill),
    ],
  };
}
