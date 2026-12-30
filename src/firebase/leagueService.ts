import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import type {
  FlightKitId,
  FlightRecordDoc,
  FlightSummary,
  FuelStationId,
  LeagueDoc,
  LeagueMemberDoc,
  ResearchTechId,
  UserMembershipDoc,
  UserProfileDoc,
  UserProgression,
  UserProgressionDoc,
} from '../types/game';
import { getYesterdayUtcDateKey } from '../sim/dailyMission';
import {
  decodeCodexTokens,
  decodePassportTokens,
  encodeCodexTokens,
  encodePassportTokens,
} from '../sim/careerProgression';
import { VALID_STATION_IDS, VALID_TECH_IDS } from '../sim/fuelStations';

const AVATAR_PALETTE = [
  '#06B6D4',
  '#F59E0B',
  '#10B981',
  '#A855F7',
  '#3B82F6',
  '#F43F5E',
  '#14B8A6',
  '#FB923C',
];

function sanitizeCallsign(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'Commander';
}

function sanitizeLeagueName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
  return cleaned.length >= 2 ? cleaned : 'Orbital Squadron';
}

function sanitizeLeagueDesc(raw: string): string {
  return raw.trim().slice(0, 140);
}

export function normalizeInviteCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
}

export function generateInviteCode(leagueName: string): string {
  const prefix =
    leagueName
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 4) || 'ORB';
  const digits = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}-${digits}`;
}

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export async function ensurePilotProfile(
  uid: string,
  defaultName: string
): Promise<UserProfileDoc> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileDoc;
    }

    const callsign = sanitizeCallsign(defaultName || 'Commander');
    const avatarColor = pickAvatarColor(uid);
    const payload: UserProfileDoc = {
      userId: uid,
      callsign,
      avatarColor,
      streak: 0,
      bestStreak: 0,
      totalScore: 0,
      flightsCompleted: 0,
      lastMissionDate: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updatePilotCallsign(
  uid: string,
  callsign: string,
  avatarColor: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      callsign: sanitizeCallsign(callsign),
      avatarColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserMemberships(uid: string): Promise<UserMembershipDoc[]> {
  const path = `users/${uid}/memberships`;
  try {
    const q = query(
      collection(db, 'users', uid, 'memberships'),
      where('userId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserMembershipDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPersonalFlights(uid: string): Promise<FlightRecordDoc[]> {
  const path = `users/${uid}/flights`;
  try {
    const q = query(
      collection(db, 'users', uid, 'flights'),
      where('userId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as FlightRecordDoc) }))
      .sort((a, b) => b.missionDate.localeCompare(a.missionDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

const VALID_KITS: FlightKitId[] = ['STANDARD', 'PRECISION_RCS', 'ABLATIVE_SHIELD', 'HIGH_ISP'];

export async function fetchUserProgression(uid: string): Promise<UserProgression | null> {
  const path = `users/${uid}/progression/main`;
  try {
    const ref = doc(db, 'users', uid, 'progression', 'main');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<UserProgressionDoc>;
    const activeKitId =
      data.activeKitId && VALID_KITS.includes(data.activeKitId) ? data.activeKitId : 'STANDARD';
    const researchPoints =
      typeof data.researchPoints === 'number' && Number.isFinite(data.researchPoints)
        ? Math.max(0, Math.min(100000, Math.round(data.researchPoints)))
        : 0;
    const totalResearchEarned =
      typeof data.totalResearchEarned === 'number' && Number.isFinite(data.totalResearchEarned)
        ? Math.max(researchPoints, Math.min(100000, Math.round(data.totalResearchEarned)))
        : researchPoints;
    const unlockedStationIds = Array.isArray(data.unlockedStationIds)
      ? Array.from(
          new Set(
            data.unlockedStationIds.filter(
              (s): s is FuelStationId => typeof s === 'string' && VALID_STATION_IDS.has(s as FuelStationId)
            )
          )
        ).slice(0, 16)
      : [];
    const unlockedTechIds = Array.isArray(data.unlockedTechIds)
      ? Array.from(
          new Set(
            data.unlockedTechIds.filter(
              (s): s is ResearchTechId => typeof s === 'string' && VALID_TECH_IDS.has(s as ResearchTechId)
            )
          )
        ).slice(0, 16)
      : [];

    return {
      completedContractIds: Array.isArray(data.completedContractIds)
        ? data.completedContractIds.filter((s): s is string => typeof s === 'string').slice(0, 16)
        : [],
      activeKitId,
      passport: decodePassportTokens(Array.isArray(data.passportJson) ? data.passportJson : []),
      codex: decodeCodexTokens(Array.isArray(data.codexJson) ? data.codexJson : []),
      totalAbortsSaved:
        typeof data.totalAbortsSaved === 'number' && Number.isFinite(data.totalAbortsSaved)
          ? Math.max(0, Math.min(10000, Math.round(data.totalAbortsSaved)))
          : 0,
      researchPoints,
      totalResearchEarned,
      unlockedStationIds,
      unlockedTechIds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProgression(
  uid: string,
  progression: UserProgression
): Promise<void> {
  const path = `users/${uid}/progression/main`;
  try {
    const ref = doc(db, 'users', uid, 'progression', 'main');
    const snap = await getDoc(ref);
    const activeKitId = VALID_KITS.includes(progression.activeKitId)
      ? progression.activeKitId
      : 'STANDARD';
    const completedContractIds = Array.from(new Set(progression.completedContractIds)).slice(0, 16);
    const passportJson = encodePassportTokens(progression.passport).slice(0, 48);
    const codexJson = encodeCodexTokens(progression.codex ?? {}).slice(0, 48);
    const totalAbortsSaved = Math.max(0, Math.min(10000, Math.round(progression.totalAbortsSaved)));
    const researchPoints = Math.max(0, Math.min(100000, Math.round(progression.researchPoints ?? 0)));
    const totalResearchEarned = Math.max(
      researchPoints,
      Math.min(100000, Math.round(progression.totalResearchEarned ?? researchPoints))
    );
    const unlockedStationIds = Array.from(
      new Set(
        (progression.unlockedStationIds ?? []).filter((s): s is FuelStationId =>
          VALID_STATION_IDS.has(s)
        )
      )
    ).slice(0, 16);
    const unlockedTechIds = Array.from(
      new Set(
        (progression.unlockedTechIds ?? []).filter((s): s is ResearchTechId =>
          VALID_TECH_IDS.has(s)
        )
      )
    ).slice(0, 16);

    if (snap.exists()) {
      await updateDoc(ref, {
        completedContractIds,
        activeKitId,
        passportJson,
        codexJson,
        totalAbortsSaved,
        researchPoints,
        totalResearchEarned,
        unlockedStationIds,
        unlockedTechIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: UserProgressionDoc = {
        userId: uid,
        completedContractIds,
        activeKitId,
        passportJson,
        codexJson,
        totalAbortsSaved,
        researchPoints,
        totalResearchEarned,
        unlockedStationIds,
        unlockedTechIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createPrivateLeague(params: {
  profile: UserProfileDoc;
  name: string;
  description: string;
}): Promise<UserMembershipDoc> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Must be signed in to create a squadron.');

  const cleanName = sanitizeLeagueName(params.name);
  const cleanDesc = sanitizeLeagueDesc(params.description);
  const leagueId = `sq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  // Ensure invite code is unique
  let code = generateInviteCode(cleanName);
  const existingCode = await getDoc(doc(db, 'leagueCodes', code));
  if (existingCode.exists()) {
    code = generateInviteCode(`${cleanName}X`);
  }

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  const leagueDoc: LeagueDoc = {
    leagueId,
    name: cleanName,
    description: cleanDesc,
    code,
    ownerId: uid,
    createdAt: nowTs,
    updatedAt: nowTs,
  };

  const memberDoc: LeagueMemberDoc = {
    userId: uid,
    leagueId,
    callsign: params.profile.callsign,
    avatarColor: params.profile.avatarColor,
    role: 'owner',
    totalScore: 0,
    bestDailyScore: 0,
    flightsCount: 0,
    streak: params.profile.streak,
    lastMissionDate: '',
    joinedAt: nowTs,
    updatedAt: nowTs,
  };

  const membershipIndex: UserMembershipDoc = {
    userId: uid,
    leagueId,
    leagueName: cleanName,
    code,
    role: 'owner',
    joinedAt: nowTs,
  };

  batch.set(doc(db, 'leagues', leagueId), leagueDoc);
  batch.set(doc(db, 'leagueCodes', code), {
    code,
    leagueId,
    leagueName: cleanName,
    ownerId: uid,
    createdAt: nowTs,
  });
  batch.set(doc(db, 'leagues', leagueId, 'members', uid), memberDoc);
  batch.set(doc(db, 'users', uid, 'memberships', leagueId), membershipIndex);

  try {
    await batch.commit();
    return membershipIndex;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${leagueId}`);
  }
}

export async function joinLeagueByCode(params: {
  profile: UserProfileDoc;
  rawCode: string;
}): Promise<UserMembershipDoc> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Must be signed in to join a squadron.');

  const code = normalizeInviteCode(params.rawCode);
  if (code.length < 4) {
    throw new Error('Enter a valid invite code (for example, ORBI-420).');
  }

  let codeSnap;
  try {
    codeSnap = await getDoc(doc(db, 'leagueCodes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `leagueCodes/${code}`);
  }

  if (!codeSnap.exists()) {
    throw new Error(`No squadron found for invite code "${code}".`);
  }

  const codeData = codeSnap.data() as {
    leagueId: string;
    leagueName: string;
    code: string;
  };

  // Check if already a member
  const existingMem = await getDoc(doc(db, 'users', uid, 'memberships', codeData.leagueId));
  if (existingMem.exists()) {
    return existingMem.data() as UserMembershipDoc;
  }

  const nowTs = serverTimestamp();
  const membershipIndex: UserMembershipDoc = {
    userId: uid,
    leagueId: codeData.leagueId,
    leagueName: codeData.leagueName,
    code: codeData.code,
    role: 'member',
    joinedAt: nowTs,
  };

  const memberDoc: LeagueMemberDoc = {
    userId: uid,
    leagueId: codeData.leagueId,
    callsign: params.profile.callsign,
    avatarColor: params.profile.avatarColor,
    role: 'member',
    totalScore: 0,
    bestDailyScore: 0,
    flightsCount: 0,
    streak: params.profile.streak,
    lastMissionDate: '',
    joinedAt: nowTs,
    updatedAt: nowTs,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'leagues', codeData.leagueId, 'members', uid), memberDoc);
  batch.set(doc(db, 'users', uid, 'memberships', codeData.leagueId), membershipIndex);

  try {
    await batch.commit();
    return membershipIndex;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leagues/${codeData.leagueId}/members/${uid}`);
  }
}

export async function fetchGlobalDailyBoard(missionDate: string): Promise<FlightRecordDoc[]> {
  const path = 'dailyFlights';
  try {
    const q = query(
      collection(db, 'dailyFlights'),
      where('isPublic', '==', true),
      where('missionDate', '==', missionDate),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as FlightRecordDoc) }))
      .sort((a, b) => b.score - a.score || b.fuelRemainingPct - a.fuelRemainingPct);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchLeagueStandingsAndFlights(
  leagueId: string,
  missionDate: string
): Promise<{ members: LeagueMemberDoc[]; todayFlights: FlightRecordDoc[] }> {
  try {
    const [membersSnap, flightsSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'leagues', leagueId, 'members'),
          where('leagueId', '==', leagueId),
          limit(50)
        )
      ),
      getDocs(
        query(
          collection(db, 'leagues', leagueId, 'flights'),
          where('leagueId', '==', leagueId),
          where('missionDate', '==', missionDate),
          limit(50)
        )
      ),
    ]);

    const members = membersSnap.docs
      .map((d) => d.data() as LeagueMemberDoc)
      .sort((a, b) => b.totalScore - a.totalScore || b.bestDailyScore - a.bestDailyScore);

    const todayFlights = flightsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as FlightRecordDoc) }))
      .sort((a, b) => b.score - a.score || b.fuelRemainingPct - a.fuelRemainingPct);

    return { members, todayFlights };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `leagues/${leagueId}/flights`);
  }
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function buildFlightPayload(params: {
  uid: string;
  profile: UserProfileDoc;
  summary: FlightSummary;
  leagueId: string;
  isPublic: boolean;
  existingCreatedAt?: unknown;
}): FlightRecordDoc {
  const { uid, profile, summary, leagueId, isPublic, existingCreatedAt } = params;
  const clampedGhost = summary.ghostCoords
    .slice(0, 160)
    .map((n) => (Number.isFinite(n) ? Math.round(n) : 0));

  return {
    userId: uid,
    leagueId,
    isPublic,
    missionDate: summary.missionDate,
    missionNumber: clampInt(summary.missionNumber, 1, 100000),
    missionTitle: (summary.missionTitle || 'Daily Flight').slice(0, 64),
    callsign: profile.callsign,
    avatarColor: profile.avatarColor,
    score: clampInt(summary.score.total, 0, 1000),
    attemptNumber: clampInt(summary.attemptNumber, 1, 3),
    fuelRemainingPct: clampInt(summary.fuelRemainingPct, 0, 100),
    maxAltitudeKm: clampInt(summary.maxAltitudeKm, 0, 2000000),
    minMoonDistKm: clampInt(summary.minMoonDistKm, 0, 2000000),
    reachedOrbit: Boolean(summary.reachedOrbit),
    reachedMoonSoi: Boolean(summary.reachedMoonSoi),
    landedMoon: Boolean(summary.landedMoon),
    splashedDown: Boolean(summary.splashedDown),
    boatsSafe: clampInt(summary.boatsSafe, 0, 11),
    outcome: summary.score.outcome,
    ghostCoords: clampedGhost,
    eggDiscovered: Boolean(summary.eggDiscovered),
    cluesDecoded: clampInt(summary.cluesDecoded ?? 0, 0, 3),
    createdAt: existingCreatedAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function submitOfficialDailyFlight(params: {
  profile: UserProfileDoc;
  memberships: UserMembershipDoc[];
  summary: FlightSummary;
}): Promise<UserProfileDoc> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required to submit official daily score.');

  const { profile, memberships, summary } = params;
  const dateKey = summary.missionDate;
  const flightDocId = `${dateKey}_${uid}`;

  // 1. Check previous personal daily flight to preserve highest score & calculate delta
  const personalRef = doc(db, 'users', uid, 'flights', dateKey);
  let prevScore = 0;
  let existingPersonal: FlightRecordDoc | null = null;
  try {
    const snap = await getDoc(personalRef);
    if (snap.exists()) {
      existingPersonal = snap.data() as FlightRecordDoc;
      prevScore = existingPersonal.score;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/flights/${dateKey}`);
  }

  const isImproved = !existingPersonal || summary.score.total >= prevScore;
  const scoreDelta = existingPersonal ? Math.max(0, summary.score.total - prevScore) : summary.score.total;

  // Compute updated streak
  const yesterday = getYesterdayUtcDateKey(dateKey);
  let nextStreak = profile.streak;
  if (profile.lastMissionDate !== dateKey) {
    nextStreak = profile.lastMissionDate === yesterday ? profile.streak + 1 : 1;
  }
  const nextBestStreak = Math.max(profile.bestStreak, nextStreak);
  const nextFlightsCompleted =
    profile.lastMissionDate === dateKey ? profile.flightsCompleted : profile.flightsCompleted + 1;
  const nextTotalScore = profile.totalScore + scoreDelta;

  // Update personal flight + global daily flight if first attempt or higher score
  if (isImproved) {
    const personalPayload = buildFlightPayload({
      uid,
      profile,
      summary: existingPersonal
        ? { ...summary, attemptNumber: Math.max(existingPersonal.attemptNumber, summary.attemptNumber) }
        : summary,
      leagueId: '',
      isPublic: false,
      existingCreatedAt: existingPersonal?.createdAt,
    });

    try {
      if (existingPersonal) {
        const { createdAt: _c, userId: _u, leagueId: _l, isPublic: _p, missionDate: _md, missionNumber: _mn, missionTitle: _mt, ...updatable } = personalPayload;
        void _c; void _u; void _l; void _p; void _md; void _mn; void _mt;
        await updateDoc(personalRef, updatable);
      } else {
        await setDoc(personalRef, personalPayload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/flights/${dateKey}`);
    }

    // Global Daily Board
    const globalRef = doc(db, 'dailyFlights', flightDocId);
    let existingGlobal: FlightRecordDoc | null = null;
    try {
      const globalSnap = await getDoc(globalRef);
      existingGlobal = globalSnap.exists() ? (globalSnap.data() as FlightRecordDoc) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `dailyFlights/${flightDocId}`);
    }

    const globalPayload = buildFlightPayload({
      uid,
      profile,
      summary: existingGlobal
        ? { ...summary, attemptNumber: Math.max(existingGlobal.attemptNumber, summary.attemptNumber) }
        : summary,
      leagueId: '',
      isPublic: true,
      existingCreatedAt: existingGlobal?.createdAt,
    });
    try {
      if (existingGlobal) {
        const { createdAt: _c, userId: _u, leagueId: _l, isPublic: _p, missionDate: _md, missionNumber: _mn, missionTitle: _mt, ...updatable } = globalPayload;
        void _c; void _u; void _l; void _p; void _md; void _mn; void _mt;
        await updateDoc(globalRef, updatable);
      } else {
        await setDoc(globalRef, globalPayload);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        existingGlobal ? OperationType.UPDATE : OperationType.CREATE,
        `dailyFlights/${flightDocId}`
      );
    }
  }

  // Update User Profile Stats
  try {
    await updateDoc(doc(db, 'users', uid), {
      streak: nextStreak,
      bestStreak: nextBestStreak,
      totalScore: nextTotalScore,
      flightsCompleted: nextFlightsCompleted,
      lastMissionDate: dateKey,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  // Sync to every joined Private League
  for (const membership of memberships) {
    const lId = membership.leagueId;
    const lFlightRef = doc(db, 'leagues', lId, 'flights', flightDocId);
    const lMemberRef = doc(db, 'leagues', lId, 'members', uid);

    try {
      const [lfSnap, lmSnap] = await Promise.all([getDoc(lFlightRef), getDoc(lMemberRef)]);
      if (!lmSnap.exists()) continue;

      const existingLf = lfSnap.exists() ? (lfSnap.data() as FlightRecordDoc) : null;
      const prevLeagueScore = existingLf ? existingLf.score : 0;
      const shouldWriteLeagueFlight = !existingLf || summary.score.total >= prevLeagueScore;

      if (shouldWriteLeagueFlight) {
        const lfPayload = buildFlightPayload({
          uid,
          profile,
          summary: existingLf
            ? { ...summary, attemptNumber: Math.max(existingLf.attemptNumber, summary.attemptNumber) }
            : summary,
          leagueId: lId,
          isPublic: false,
          existingCreatedAt: existingLf?.createdAt,
        });

        if (existingLf) {
          const { createdAt: _c, userId: _u, leagueId: _l, isPublic: _p, missionDate: _md, missionNumber: _mn, missionTitle: _mt, ...updatable } = lfPayload;
          void _c; void _u; void _l; void _p; void _md; void _mn; void _mt;
          await updateDoc(lFlightRef, updatable);
        } else {
          await setDoc(lFlightRef, lfPayload);
        }

        const lmData = lmSnap.data() as LeagueMemberDoc;
        const leagueDelta = lfSnap.exists()
          ? Math.max(0, summary.score.total - prevLeagueScore)
          : summary.score.total;

        await updateDoc(lMemberRef, {
          callsign: profile.callsign,
          avatarColor: profile.avatarColor,
          totalScore: lmData.totalScore + leagueDelta,
          bestDailyScore: Math.max(lmData.bestDailyScore, summary.score.total),
          flightsCount: lmData.lastMissionDate === dateKey ? lmData.flightsCount : lmData.flightsCount + 1,
          streak: nextStreak,
          lastMissionDate: dateKey,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `leagues/${lId}/flights/${flightDocId}`);
    }
  }

  return {
    ...profile,
    streak: nextStreak,
    bestStreak: nextBestStreak,
    totalScore: nextTotalScore,
    flightsCompleted: nextFlightsCompleted,
    lastMissionDate: dateKey,
  };
}
