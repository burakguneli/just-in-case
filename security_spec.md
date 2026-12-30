# Security Specification — Just In Case Orbital Leagues

## 1. Data Invariants
1. **Owner-Only Pilot Profiles**: `users/{userId}`, `users/{userId}/memberships/{leagueId}`, and `users/{userId}/flights/{flightId}` are readable and writable exclusively by the authenticated, email-verified user whose `request.auth.uid == userId`. No PII (email, phone, address) is stored in any collection.
2. **Invite-Code Privacy**: `leagueCodes/{code}` supports single-document `get` only (never `list`), preventing enumeration of private leagues.
3. **League Master Gate**: Access to `leagues/{leagueId}`, `leagues/{leagueId}/members/{memberId}`, and `leagues/{leagueId}/flights/{flightId}` strictly requires `exists(/databases/$(database)/documents/leagues/$(leagueId)/members/$(request.auth.uid))`. Revoking membership immediately revokes access to all league sub-resources.
4. **Atomic League Creation & Join**: Creating a league must atomically create its `leagueCodes/{code}`, `leagues/{leagueId}/members/{uid}` (with `role: 'owner'`), and `users/{uid}/memberships/{leagueId}` in one batch (`existsAfter`). Joining a league requires the parent league to exist, prevents self-promoting to `'owner'`, and atomically writes the user's membership index.
5. **Score & Ghost Trajectory Bounds**: Every `FlightRecord` enforces `score` in `[0, 1000]`, `attemptNumber` in `[1, 3]`, `fuelRemainingPct` in `[0, 100]`, `boatsSafe` in `[0, 9]`, and `ghostCoords` bounded to `<= 160` numbers (80 `(x, y)` world-relative samples).
6. **Immutable Ownership & Server Timestamps**: `userId`, `ownerId`, `leagueId`, `missionDate`, and `createdAt` are immutable after creation. All `createdAt` / `updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Flight**: User B creates `/dailyFlights/2026-12-27_userA` with `userId: "userA"`.
2. **Score Inflation**: User A submits a `FlightRecord` with `score: 99999` (> 1000).
3. **Ghost Array DoS**: User A submits `ghostCoords` with 500 elements (> 160 limit) or a string element `["malicious"]`.
4. **Shadow Field Injection**: User A updates `/users/{uid}` adding `{ isAdmin: true }`.
5. **Unverified Email Write**: An account with `email_verified: false` attempts to create a league or flight.
6. **Private League Enumeration**: User B executes a `list` query on `/leagues` or `/leagueCodes`.
7. **Outsider League Read**: Non-member User B attempts to `get` or `list` `/leagues/{leagueId}/flights`.
8. **Role Self-Escalation**: Joining member writes `role: "owner"` on `/leagues/{leagueId}/members/{uid}`.
9. **Timestamp Forgery**: User A writes `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
10. **ID Poisoning**: User A attempts to create `/leagues/../../../etc_passwd` or a 200-char ID.
11. **Immutable Field Tampering**: User A updates `/dailyFlights/{id}` changing `missionDate` or `userId`.
12. **Orphaned League Member**: User A writes `/leagues/nonexistentLeague/members/{uid}` without a real parent league.
