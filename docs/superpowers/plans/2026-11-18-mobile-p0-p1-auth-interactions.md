# Mobile P0/P1 and Unified Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore iOS launch, replace the split mobile login/register flow with a safe email-or-phone authenticate-or-create exchange, and make the scoped mobile controls produce truthful, testable results.

**Architecture:** Keep the existing `User`, JWT, billing grant, Expo Router, SecureStore, Figma-derived components, and generated API client. Add one transactional authentication service, one short-lived recovery challenge table, a reproducible Expo iOS plugin, and small front-end adapters for session mode, settings, queries, notifications, and public sharing; no third-party identity platform or push system is introduced.

**Tech Stack:** Python 3.13, FastAPI, SQLAlchemy, PostgreSQL, Alembic, Pydantic, Expo 55, React Native 0.83, Expo Router, SecureStore, AsyncStorage, TypeScript 5.9, Vitest 5, Playwright, Xcode/iOS simulator.

**Spec:** `docs/superpowers/specs/2026-11-18-mobile-p0-p1-auth-interactions-design.md`

## Global Constraints

- Scope is the mobile client, authentication backend, generated shared API contract, database migration, and directly related native validation; do not redesign the Web client or generation/deployment/billing systems.
- Do not connect Google, GitHub, or Apple OAuth. Keep all three controls in their current visual positions with explicit disabled/not-open semantics.
- Preserve the Mibo illustration, background glow, fonts, primary-button treatment, two-field login layout, current Figma-derived geometry, reduced-motion behavior, and portrait configuration.
- New authentication accepts only `account` and `password`; it never accepts a user ID, developer flag, quota, role, or permission claim.
- A mainland China 11-digit mobile number without a country code normalizes to `+86`; international numbers require an explicit E.164 country code. Strip spaces and hyphens only; do not guess other regions.
- A contact identifier is not proof of ownership. New email/phone values remain unverified until a separate delivery challenge succeeds.
- Preserve existing usernames, user IDs, JWT subjects, password hashes, account activity flags, registration-grant policy/version/amount, and old `/auth/register` and `/auth/login` compatibility.
- A wrong password or inactive account must never create a user, reactivate a user, overwrite a password, or issue a second registration grant.
- Concurrent first submissions for one normalized identifier produce one user and one grant. The losing transaction re-reads the winner and verifies the submitted password.
- New and reset passwords are 8–72 UTF-8 bytes. Existing accounts may still log in with their current password even if it predates that creation rule.
- “Remember me” means persistent SecureStore/browser-adapter storage; unchecked means process-memory storage only. Both remain bounded by server token expiry. Logout clears both.
- Password recovery secrets are random, short-lived, one-use, rate-limited, stored only as keyed digests, and never logged. Missing delivery configuration returns a real unavailable result, not “sent”.
- Never send a real recovery email/SMS during local tests. Real delivery remains `NOT_RUN` until the user supplies and confirms a controlled provider and target environment.
- Store/community controls use persisted API fields. Do not invent categories, counts, heat, likes, comments, badges, notifications, public URLs, or private-content sharing.
- Task notifications are a current-account view of existing app/job snapshots; they are not push notifications or social messages. State and late responses must be account-isolated.
- Share only public publication/deep-link destinations without tokens or private app/favorite metadata. Cancellation is not success.
- Touch targets are at least 44×44pt; verify 320/375/430pt, a short screen, safe areas, keyboard open/closed, loading, failure, empty, selected, and service-unavailable states.
- Use a version-controlled Expo config plugin; do not treat edits under ignored `frontend/ios/` or `node_modules/` as the fix.
- Do not suppress React warnings or LogBox. Capture the repeated key and component stack, then fix the generating list.
- Do not run production deployment, remote migration, real delivery, cleanup, or external account creation. Use only the dedicated `intellideploy_test` database for automated backend tests.
- Preserve unrelated working-tree files and generated native output directories. Do not stage `frontend/.native-*-derived/`, `frontend/dist-native-render-performance/`, root `ios/`, or user WIP.
- Keep missing external/device evidence explicit: Android device validation and real recovery delivery are `NOT_RUN`; a build/export is not a launch or interaction PASS.

---

## Execution Order and File Map

Run implementation sequentially from `/Users/bytedance/Projects/my/byte-intelli` on `main`. Before Task 1, record `git status --short --branch` and the starting commit in `.superpowers/sdd/2026-11-18-mobile-p0-p1-auth-interactions/baseline.txt`; do not switch the main checkout or reuse the historical frontend-only worktree for this backend-plus-mobile change.

| Task | Independently reviewable deliverable | Main files |
| --- | --- | --- |
| 1 | Identifier rules, schema, guarded migration, read-only collision audit | `backend/app/auth/identifiers.py`, `backend/app/models/user.py`, `backend/alembic/versions/0015_unified_auth.py`, `scripts/audit_auth_identifiers.py` |
| 2 | Atomic authenticate-or-create exchange, compatibility, token generation invalidation | `backend/app/auth/service.py`, `backend/app/routers/auth.py`, `backend/app/utils/security.py`, `backend/app/schemas/user.py` |
| 3 | Rate-limited recovery challenges and configured delivery boundary | `backend/app/auth/recovery.py`, `backend/app/auth/delivery.py`, `backend/app/routers/auth.py`, `backend/app/config.py` |
| 4 | Generated contract, mobile auth adapter, memory/persistent session modes | `packages/api-client/`, `frontend/services/api.ts`, `frontend/services/authStorage.ts` |
| 5 | Unified login UI, register redirect, recovery route, duplicate-key fix | `frontend/screens/login/LoginScreen.tsx`, `frontend/app/register.tsx`, `frontend/components/mobile/FigmaTree.tsx`, new auth-support screens |
| 6 | Reproducible UIScene lifecycle and one React Native linkage path | `frontend/plugins/withIntelliDeployIOS.js`, `frontend/app.config.js`, existing scene patch/test, native inspection script |
| 7 | Shared settings and privacy behavior | `frontend/screens/settings/SettingsScreen.tsx`, `frontend/screens/legal/PrivacyScreen.tsx` |
| 8 | Store category/filter/settings interactions | `frontend/features/store/StoreScreen.tsx`, `frontend/features/store/publicationViewModel.ts` |
| 9 | Server-scoped community search and truthful latest-ten entry | community service/router/client and mobile community screen/hook |
| 10 | Account-isolated task notification view | `frontend/features/notifications/`, `frontend/screens/notifications/NotificationsScreen.tsx` |
| 11 | Safe public share adapter and community/ranking/library actions | `frontend/services/publicShare.ts` and the three scoped screens |
| 12 | Focused regression, native launch proof, and honest acceptance record | targeted tests and `docs/superpowers/handoffs/2026-11-18-mobile-p0-p1-auth-interactions-acceptance.md` |

Dependencies: `1 → 2 → 3 → 4 → 5`; Task 6 follows Task 5 so the installed native app can exercise the real login route. Tasks `7 → 8 → 9 → 10 → 11` are sequential to avoid concurrent edits to shared navigation and fixtures. Task 12 runs last.

## Shared Interfaces

Backend exports use these exact signatures:

- `normalize_account(raw: str, *, allow_username: bool = True) -> NormalizedAccount`
- `validate_new_password(password: str) -> str`
- `authenticate_or_create(session: Session, account: str, password: str) -> AuthenticationResult`
- `RecoveryDelivery.available_for(channel: Literal["email", "sms"]) -> bool`
- `RecoveryDelivery.send(*, channel: Literal["email", "sms"], destination: str, code: str, expires_minutes: int) -> None`

Frontend exports use these exact declarations:

```ts
export type SessionMode = 'memory' | 'persistent';
export function getToken(): Promise<string | null>;
export function setToken(token: string, mode: SessionMode): Promise<void>;
export function clearToken(): Promise<void>;

// frontend/services/publicShare.ts
export type PublicShareTarget = {kind: 'community' | 'publication'; publicationId?: string; title: string};
export type PublicShareResult = 'shared' | 'dismissed' | 'unsupported';
export function sharePublicTarget(target: PublicShareTarget): Promise<PublicShareResult>;
```

---

### Task 1: Normalize Identifiers and Add a Guarded Authentication Schema

**Files:**
- Create: `backend/app/auth/__init__.py`
- Create: `backend/app/auth/identifiers.py`
- Create: `backend/alembic/versions/0015_unified_auth.py`
- Create: `scripts/audit_auth_identifiers.py`
- Create: `tests/phase1/test_auth_identifiers.py`
- Modify: `backend/app/models/user.py`
- Modify: `backend/app/schemas/user.py`
- Modify: `tests/phase1/test_migrations.py`

**Interfaces:** Produces `NormalizedAccount`, password creation validation, nullable `User.email`, unique nullable `email_normalized`/`phone_e164`, verification flags, `auth_version`, and `password_recovery_challenges`. Consumed by Tasks 2 and 3.

- [ ] **Step 1: Write identifier and migration RED tests**

```python
def test_account_normalization_is_explicit_and_stable():
    assert normalize_account(" User@Example.COM ") == NormalizedAccount("email", "user@example.com")
    assert normalize_account("138-0013-8000") == NormalizedAccount("phone", "+8613800138000")
    assert normalize_account("+1 415-555-2671") == NormalizedAccount("phone", "+14155552671")
    assert normalize_account("legacy-owner") == NormalizedAccount("username", "legacy-owner")
    with pytest.raises(ValueError, match="国家码"):
        normalize_account("4155552671")

def test_new_password_uses_bcrypt_byte_boundary():
    assert validate_new_password("12345678") == "12345678"
    with pytest.raises(ValueError): validate_new_password("短")
    with pytest.raises(ValueError): validate_new_password("界" * 25)
```

Extend the isolated-schema migration test to assert nullable `email`, unique `email_normalized` and `phone_e164`, `auth_version=0`, verification flags false, and a recovery table whose secret column is named `code_digest` rather than `code`.

- [ ] **Step 2: Run RED**

Run: `PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_auth_identifiers.py tests/phase1/test_migrations.py -q`

Expected: FAIL because the auth package, revision `0015`, and new columns do not exist.

- [ ] **Step 3: Implement normalization and model/schema fields**

```python
def normalize_account(raw: str, *, allow_username: bool = True) -> NormalizedAccount:
    value = raw.strip()
    if "@" in value:
        local, separator, domain = value.partition("@")
        if not local or separator != "@" or not domain or "@" in domain:
            raise ValueError("邮箱格式无效")
        return NormalizedAccount("email", f"{local}@{domain}".casefold())
    compact = value.replace(" ", "").replace("-", "")
    if compact.isdigit() and len(compact) == 11 and compact.startswith("1"):
        return NormalizedAccount("phone", "+86" + compact)
    if compact.startswith("+") and compact[1:].isdigit() and 8 <= len(compact[1:]) <= 15:
        return NormalizedAccount("phone", compact)
    if compact.isdigit():
        raise ValueError("国际手机号必须包含国家码")
    if allow_username and value and len(value) <= 150:
        return NormalizedAccount("username", value)
    raise ValueError("账号格式无效")

def validate_new_password(password: str) -> str:
    size = len(password.encode("utf-8"))
    if size < 8 or size > 72:
        raise ValueError("密码必须为 8–72 个 UTF-8 字节")
    return password
```

`User.email` becomes nullable; add `email_normalized`, `phone_e164`, `email_verified`, `phone_verified`, and `auth_version`. `UserResponse.email` becomes `str | None`; do not expose a full phone number.

- [ ] **Step 4: Add the guarded migration and read-only audit**

The audit selects `lower(trim(email))`, prints only conflicting user IDs and masked domains, and exits nonzero on collisions. The migration performs the same collision query before backfilling `email_normalized`; if a collision exists, raise `RuntimeError("Run scripts/audit_auth_identifiers.py and resolve normalized email conflicts")` before adding the unique index. Create `password_recovery_challenges` with `user_id`, `account_digest`, `channel`, `code_digest`, `expires_at`, `attempts`, `consumed_at`, and `created_at`; no plaintext contact or secret column is allowed.

```bash
DATABASE_URL=postgresql+psycopg://intellideploy:dev-only@127.0.0.1:55432/intellideploy_test \
  PYTHONPATH=backend .venv/bin/python scripts/audit_auth_identifiers.py
```

- [ ] **Step 5: Run GREEN and migration round-trip**

Run: `PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_auth_identifiers.py tests/phase1/test_migrations.py -q`

Expected: PASS, including upgrade → downgrade → upgrade in an isolated PostgreSQL schema.

- [ ] **Step 6: Commit**

```bash
git add backend/app/auth backend/app/models/user.py backend/app/schemas/user.py backend/alembic/versions/0015_unified_auth.py scripts/audit_auth_identifiers.py tests/phase1/test_auth_identifiers.py tests/phase1/test_migrations.py
git commit -m "feat(auth): add normalized account schema"
```

### Task 2: Add the Atomic Authenticate-or-Create Exchange

**Files:**
- Create: `backend/app/auth/service.py`
- Create: `tests/phase1/test_unified_auth.py`
- Modify: `backend/app/routers/auth.py`
- Modify: `backend/app/schemas/user.py`
- Modify: `backend/app/utils/security.py`
- Modify: `backend/app/config.py`

**Interfaces:** Consumes Task 1 normalization/schema. Produces `POST /auth/exchange` returning `{access_token, token_type, created}` and versioned JWTs. Keeps old endpoints working.

- [ ] **Step 1: Write endpoint RED tests**

```python
def test_email_exchange_creates_once_and_reuses_the_same_user(api_client, session_factory):
    first = api_client.post('/auth/exchange', json={'account':'New@Example.com','password':'new-password'})
    second = api_client.post('/auth/exchange', json={'account':' new@example.COM ','password':'new-password'})
    assert first.status_code == second.status_code == 200
    assert first.json()['created'] is True and second.json()['created'] is False
    with session_factory() as session:
        users = list(session.scalars(select(User).where(User.email_normalized == 'new@example.com')))
        grants = list(session.scalars(select(QuotaGrant).where(QuotaGrant.payer_id == users[0].id)))
    assert len(users) == len(grants) == 1

def test_exchange_never_creates_after_wrong_password_or_inactive_match(api_client):
    assert api_client.post('/auth/exchange', json={'account':'owner@test','password':'wrong-password'}).status_code == 401
    assert api_client.post('/auth/exchange', json={'account':'missing-legacy-name','password':'valid-password'}).status_code == 401
```

Add a `ThreadPoolExecutor` test that submits the same new phone/password twice and asserts one user, one grant, one `created=True`, and one `created=False`. Add old username/email login and inactive-user cases.

- [ ] **Step 2: Run RED**

Run: `PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_unified_auth.py -q`

Expected: FAIL with 404 for `/auth/exchange`.

- [ ] **Step 3: Implement the service transaction**

```python
def authenticate_or_create(session: Session, account: str, password: str) -> AuthenticationResult:
    identity = normalize_account(account)
    user = find_user(session, identity, lock=True)
    if user:
        if not user.is_active or not verify_password(password, user.hashed_password):
            raise AuthenticationRejected()
        return AuthenticationResult(user, False)
    if identity.kind == "username":
        raise AuthenticationRejected()
    validate_new_password(password)
    try:
        with session.begin_nested():
            user = User(username=f"u_{uuid4().hex}", email=identity.value if identity.kind == "email" else None,
                        email_normalized=identity.value if identity.kind == "email" else None,
                        phone_e164=identity.value if identity.kind == "phone" else None,
                        hashed_password=get_password_hash(password))
            session.add(user); session.flush()
            grant_registration_quota(session, user)
    except IntegrityError:
        user = find_user(session, identity, lock=True)
        if not user or not user.is_active or not verify_password(password, user.hashed_password):
            raise AuthenticationRejected()
        return AuthenticationResult(user, False)
    return AuthenticationResult(user, True)
```

The route commits once after the service returns. `grant_registration_quota` calls `grant(session, user.id, f"register:{FREE_GRANT_POLICY_VERSION}", FREE_GRANT_UNITS, "FREE", expires_at)` without changing amount or expiry.

Keep `/auth/register` as a compatibility endpoint and populate both `email` and `email_normalized` there. Guard `/auth/exchange` with `UNIFIED_AUTH_ENABLED=true`; when disabled it returns `503 NEW_AUTH_DISABLED` without changing the old endpoints or existing users.

- [ ] **Step 4: Version tokens without breaking old credentials**

`create_access_token` includes `ver=user.auth_version`. `get_current_user` treats an absent `ver` as `0`, so existing tokens remain valid while `auth_version == 0`; after a recovery increments the version, old and version-mismatched tokens return 401. Check `is_active` before returning a token.

```python
access_token = create_access_token({"sub": result.user.username, "ver": result.user.auth_version})
return AuthExchangeResponse(access_token=access_token, token_type="bearer", created=result.created)
```

- [ ] **Step 5: Run focused auth regression**

Run: `PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_unified_auth.py tests/phase1/test_apps_api.py tests/phase1/test_evaluation_access.py -q`

Expected: PASS; old `/auth/register` and `/auth/login` fixtures still work.

- [ ] **Step 6: Commit**

```bash
git add backend/app/auth/service.py backend/app/routers/auth.py backend/app/schemas/user.py backend/app/utils/security.py backend/app/config.py tests/phase1/test_unified_auth.py
git commit -m "feat(auth): exchange credentials atomically"
```

### Task 3: Implement Secure Password Recovery Behind a Real Delivery Boundary

**Files:**
- Create: `backend/app/auth/delivery.py`
- Create: `backend/app/auth/models.py`
- Create: `backend/app/auth/recovery.py`
- Create: `tests/phase1/test_password_recovery.py`
- Modify: `backend/app/models/user.py`
- Modify: `backend/app/routers/auth.py`
- Modify: `backend/app/schemas/user.py`
- Modify: `backend/app/config.py`
- Modify: `backend/.env.example`

**Interfaces:** Consumes Task 1 challenge table and Task 2 token version. Produces `POST /auth/password-recovery/request` and `/confirm`. SMTP is the only built-in real adapter; SMS and real SMTP validation stay `NOT_RUN` without confirmed configuration.

- [ ] **Step 1: Write recovery RED tests with an injected fake delivery**

```python
def test_recovery_is_single_use_and_revokes_old_token(api_client, fake_recovery_delivery):
    old = api_client.post('/auth/exchange', json={
        'account':'owner@test','password':'a-secure-test-password'}).json()['access_token']
    response = api_client.post('/auth/password-recovery/request', json={'account':'owner@test'})
    assert response.status_code == 202
    code = fake_recovery_delivery.messages[0].code
    assert api_client.post('/auth/password-recovery/confirm', json={
        'account':'owner@test','code':code,'new_password':'replacement-password'}).status_code == 204
    assert api_client.post('/auth/password-recovery/confirm', json={
        'account':'owner@test','code':code,'new_password':'another-password'}).status_code == 400
    assert api_client.get('/auth/me', headers={'Authorization':f'Bearer {old}'}).status_code == 401
```

Also assert: unknown and known account requests have the same 202 shape; missing adapter returns 503; sixth wrong attempt is locked; expiry fails; two sends inside the configured interval return 429; captured logs contain neither code nor new password.

- [ ] **Step 2: Run RED**

Run: `PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_password_recovery.py -q`

Expected: FAIL because both endpoints and delivery dependency are absent.

- [ ] **Step 3: Implement digest, expiry, attempt, and rate-limit rules**

Use `secrets.randbelow(100_000_000)` for an eight-digit code and `hmac.new(SECRET_KEY.encode(), f"{challenge.id}:{code}".encode(), sha256).hexdigest()` for storage. Defaults: 10-minute expiry, 5 attempts, one send per identifier per 60 seconds. Store `account_digest = HMAC(SECRET_KEY, normalized account)` even for unknown accounts so rate limits do not require plaintext contact.

```python
def confirm_recovery(session: Session, account: str, code: str, new_password: str, now: datetime) -> None:
    identity = normalize_account(account, allow_username=True)
    challenge = latest_open_challenge(session, digest_account(identity), now, lock=True)
    if not challenge or challenge.attempts >= 5:
        raise RecoveryRejected()
    challenge.attempts += 1
    if not hmac.compare_digest(challenge.code_digest, digest_code(challenge.id, code)):
        raise RecoveryRejected()
    validate_new_password(new_password)
    user = session.get(User, challenge.user_id) if challenge.user_id else None
    if not user or not user.is_active:
        raise RecoveryRejected()
    user.hashed_password = get_password_hash(new_password)
    user.auth_version += 1
    challenge.consumed_at = now
```

- [ ] **Step 4: Add configured SMTP delivery without logging secrets**

Use `smtplib.SMTP`/`SMTP_SSL` and `email.message.EmailMessage`; require host, sender, and TLS mode together. The default dependency returns an unavailable adapter when configuration is incomplete. Phone recovery returns 503 until an SMS adapter is explicitly configured in a later approved scope. Tests replace the dependency with an in-memory fake and never open a network connection.

- [ ] **Step 5: Run GREEN and auth regression**

Run: `PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_password_recovery.py tests/phase1/test_unified_auth.py -q`

Expected: PASS; real delivery not exercised.

- [ ] **Step 6: Commit**

```bash
git add backend/app/auth backend/app/models/user.py backend/app/routers/auth.py backend/app/schemas/user.py backend/app/config.py backend/.env.example tests/phase1/test_password_recovery.py
git commit -m "feat(auth): add guarded password recovery"
```

### Task 4: Generate the Contract and Add Explicit Mobile Session Modes

**Files:**
- Modify generated: `packages/api-client/openapi.json`
- Modify generated: `packages/api-client/src/generated.ts`
- Modify: `packages/api-client/src/client.ts`
- Modify: `packages/api-client/tests/client.test.ts`
- Modify: `frontend/services/authStorage.ts`
- Modify: `frontend/services/api.ts`
- Modify: `frontend/tests/authStorage.test.ts`

**Interfaces:** Produces `phase1Api.exchangeAuth`, `requestPasswordRecovery`, `confirmPasswordRecovery`; changes `authStorage.setToken(token, mode)` while retaining legacy-token migration.

- [ ] **Step 1: Write client/storage RED tests**

```ts
test('memory mode never persists and persistent mode survives module reload', async () => {
  const {authStorage} = await import('../services/authStorage');
  await authStorage.setToken('memory-token', 'memory');
  expect(stores.secure.size).toBe(0);
  expect(await authStorage.getToken()).toBe('memory-token');
  await authStorage.setToken('saved-token', 'persistent');
  expect(stores.secure.get('token')).toBe('saved-token');
});

test('exchange sends only account and password', async () => {
  await api.exchangeAuth('user@example.com', 'secret-password');
  expect(JSON.parse(fetchImpl.mock.calls[0][1]!.body as string)).toEqual({account:'user@example.com',password:'secret-password'});
});
```

- [ ] **Step 2: Run RED and regenerate OpenAPI**

Run:

```bash
npm --workspace frontend test -- --run tests/authStorage.test.ts
npm --workspace @intellideploy/api-client test
npm run api:generate
```

Expected before implementation: focused tests FAIL on missing session mode/client methods. Generation must produce `/auth/exchange` and both recovery paths; inspect the diff and reject unrelated API drift.

- [ ] **Step 3: Implement serialized memory/persistent storage**

```ts
let memoryToken: string | null = null;
async function setToken(token: string, mode: SessionMode) {
  memoryToken = token;
  if (mode === 'persistent') await persistentAdapter.set(token);
  else await persistentAdapter.clear();
}
async function getToken() {
  if (memoryToken) return memoryToken;
  const saved = await persistentAdapter.getAndMigrateLegacy();
  memoryToken = saved;
  return saved;
}
async function clearToken() {
  memoryToken = null;
  await persistentAdapter.clearIncludingLegacy();
}
```

Keep the existing serialized-operation queue so logout cannot race a legacy migration. If persistence fails, do not publish auth state or navigate as logged in.

- [ ] **Step 4: Add typed client and auth facade methods**

`authAPI.exchange(account, password)` uses the shared client method; `authAPI.setToken(token, remember ? 'persistent' : 'memory')` notifies listeners only after storage succeeds. Recovery methods do not automatically retry. The response interceptor clears tokens only on 401 and preserves user input at screen level.

- [ ] **Step 5: Run GREEN**

Run:

```bash
npm --workspace @intellideploy/api-client test
npm --workspace @intellideploy/api-client run build
npm --workspace frontend test -- --run tests/authStorage.test.ts
npm --workspace frontend run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/api-client frontend/services/api.ts frontend/services/authStorage.ts frontend/tests/authStorage.test.ts
git commit -m "feat(mobile): add unified auth session modes"
```

### Task 5: Convert the Mobile Authentication Experience

**Files:**
- Create: `frontend/screens/auth/PasswordRecoveryScreen.tsx`
- Create: `frontend/app/password-recovery.tsx`
- Create: `frontend/tests/passwordRecovery.test.tsx`
- Modify: `frontend/screens/login/LoginScreen.tsx`
- Modify: `frontend/app/register.tsx`
- Modify: `frontend/app/_layout.tsx`
- Modify: `frontend/components/mobile/FigmaTree.tsx`
- Modify: `frontend/e2e/mobile-login.spec.ts`

**Interfaces:** Consumes Task 4 auth/session APIs. Produces one two-field entry, safe `next`, functional privacy/settings/recovery navigation, register compatibility redirect, and warning-free Figma tree keys.

- [ ] **Step 1: Replace disabled/old-flow assertions with RED behavior tests**

```ts
test('one submit creates or logs in and honors remember mode plus safe next', async ({page}) => {
  await page.route('**/auth/exchange', route => route.fulfill({json:{access_token:'issued-token',token_type:'bearer',created:true}}));
  await page.goto('/login?next=%2Fapp-gallery');
  await page.getByTestId('login-account').fill('new@example.com');
  await page.getByTestId('login-password').fill('new-password');
  await page.getByTestId('login-privacy').click();
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/app-gallery$/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test('login renders without duplicate-key console errors', async ({page}) => {
  const errors:string[]=[]; page.on('console', message => { if (message.type()==='error') errors.push(message.text()); });
  await page.goto('/login');
  expect(errors.filter(value => value.includes('same key'))).toEqual([]);
});
```

Add cases for persistent remember mode, double-click one request, network failure retaining both inputs, 401 readable error, invalid external `next` becoming `/`, `/register?next=...` redirect, recovery click, and disabled OAuth buttons. Privacy and settings navigation become GREEN in Task 7.

- [ ] **Step 2: Run RED**

Run: `npm --workspace frontend run test:e2e:mobile -- mobile-login.spec.ts`

Expected: FAIL because login still calls `/auth/login`, register opens the old form, links are inert, and the captured repeated-key warning remains.

- [ ] **Step 3: Implement the unified submit and compatibility redirect**

```ts
const handleLogin = async () => {
  if (!canSubmit || submitRef.current) return;
  submitRef.current = true; setLoading(true); setError('');
  try {
    const result = await authAPI.exchange(account.trim(), password);
    await authAPI.setToken(result.access_token, rememberMe ? 'persistent' : 'memory');
    router.replace(safeNextPath as Href);
  } catch (cause) {
    setError(getLoginErrorMessage(cause));
  } finally {
    submitRef.current = false; setLoading(false);
  }
};
```

Change visible copy to “手机号或邮箱” and “首次使用将自动创建账号”; the old register route returns `<Redirect href={{pathname:'/login',params:{next:sanitizeNextPath(next)}}}/>` instead of rendering four fields. Keep privacy agreement as a submit gate and show the unmet conditions near the button.

- [ ] **Step 4: Implement recovery UI and fix the key generator**

Recovery has request and confirm phases, never claims delivery when the API returns 503, and retains the account after a failed code. In `FigmaTree.tsx`, use source ID plus sibling index for rendered children and mask definitions because repeated source nodes are valid Figma instances:

```tsx
const children = node.children.map((child, index) => (
  <G key={`${child.sourceNodeId}:${index}`}><Node node={child} prefix={`${prefix}-${index}`}/></G>
));
```

Do not change social option keys unless the captured component stack points there; do not suppress the warning.

- [ ] **Step 5: Run GREEN and responsive login checks**

Run:

```bash
npm --workspace frontend test -- --run tests/passwordRecovery.test.tsx tests/authStorage.test.ts
npm --workspace frontend run test:e2e:mobile -- mobile-login.spec.ts
npm --workspace frontend run typecheck
```

Expected: PASS at 320/375/430 widths and short-screen keyboard fixture; every interactive target is at least 44pt.

- [ ] **Step 6: Commit**

```bash
git add frontend/screens/auth frontend/app/password-recovery.tsx frontend/app/register.tsx frontend/app/_layout.tsx frontend/screens/login/LoginScreen.tsx frontend/components/mobile/FigmaTree.tsx frontend/tests/passwordRecovery.test.tsx frontend/e2e/mobile-login.spec.ts
git commit -m "feat(mobile): unify login and recovery flow"
```

### Task 6: Make iOS Generation Launchable and Link React Native Once

**Files:**
- Create: `frontend/plugins/withIntelliDeployIOS.js`
- Create: `frontend/scripts/inspect-ios-runtime-linkage.mjs`
- Create: `frontend/tests/iosRuntimeLinkage.test.ts`
- Modify: `frontend/app.config.js`
- Modify: `frontend/scripts/ios-scene-lifecycle-patch.mjs`
- Modify: `frontend/tests/iosSceneLifecycle.test.ts`

**Interfaces:** Produces idempotent prebuild output with UIScene/deep-link forwarding and `ios.buildReactNativeFromSource=true`, removing the prebuilt-React plus separately linked RCTSwiftUI combination. Ignored `frontend/ios/` is verification output only.

- [ ] **Step 1: Extend native generation RED tests**

```ts
test('config plugin selects source-built React and preserves scene URL forwarding', async () => {
  const generated = applyIntelliDeployIOSFixture({
    podfileProperties:{}, infoPlist:{UILaunchStoryboardName:'SplashScreen'}, appDelegate:legacyAppDelegate,
  });
  expect(generated.podfileProperties['ios.buildReactNativeFromSource']).toBe('true');
  expect(generated.infoPlist.UIApplicationSceneManifest).toBeDefined();
  expect(generated.appDelegate).toContain('func scene(_ scene: UIScene, openURLContexts');
  expect(generated.appDelegate).toContain('func scene(_ scene: UIScene, continue userActivity: NSUserActivity)');
});
```

The linkage test feeds two synthetic `nm` symbol sets to the inspector and asserts that a symbol present in both the app image and React framework makes the command fail.

- [ ] **Step 2: Run RED**

Run: `npm --workspace frontend test -- --run tests/iosSceneLifecycle.test.ts tests/iosRuntimeLinkage.test.ts`

Expected: FAIL because no config plugin/inspector exists and current app config does not invoke the patch.

- [ ] **Step 3: Implement and register the plugin**

Use `withInfoPlist`, `withAppDelegate`, and `withPodfileProperties` from `@expo/config-plugins`. Export `applyIntelliDeployIOSFixture({podfileProperties, infoPlist, appDelegate})` for the unit test, and have the real mod callbacks reuse the same pure manifest/AppDelegate transforms. Set only `ios.buildReactNativeFromSource='true'`; do not edit generated Podfile or node_modules.

```js
module.exports = function withIntelliDeployIOS(config) {
  config = withPodfileProperties(config, value => {
    value.modResults['ios.buildReactNativeFromSource'] = 'true';
    return value;
  });
  config = withInfoPlist(config, value => {
    value.modResults = patchSceneManifest(value.modResults); return value;
  });
  return withAppDelegate(config, value => {
    value.modResults.contents = patchSceneDelegate(value.modResults.contents); return value;
  });
};
```

Append `./plugins/withIntelliDeployIOS` to the existing plugin array in `app.config.js` without disturbing the component-fixture router override.

- [ ] **Step 4: Add deterministic binary inspection**

`inspect-ios-runtime-linkage.mjs` accepts the built `.app`, runs `nm -gj` on the app executable, debug dylib when present, and embedded React framework, then fails if `_TtC10RCTSwiftUI23RCTSwiftUIContainerView`, `_TtC10RCTSwiftUI18ContainerViewModel`, or `RCTSwiftUIContainerViewWrapper` is defined by more than one loaded image. It writes only binary paths and duplicate symbol names, never secrets.

```js
export function duplicateRuntimeSymbols(images) {
  const owners = new Map();
  for (const image of images) for (const symbol of image.symbols) {
    if (!owners.has(symbol)) owners.set(symbol, []);
    owners.get(symbol).push(image.path);
  }
  return [...owners].filter(([symbol, paths]) => watched.has(symbol) && paths.length > 1);
}
```

- [ ] **Step 5: Prebuild, build, install, launch, and inspect**

Run:

```bash
cd frontend && npx expo prebuild --platform ios --clean && cd ..
xcodebuild -workspace frontend/ios/IntelliDeploy.xcworkspace -scheme IntelliDeploy -configuration Debug -sdk iphonesimulator -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -derivedDataPath frontend/.mobile-auth-derived build
node frontend/scripts/inspect-ios-runtime-linkage.mjs frontend/.mobile-auth-derived/Build/Products/Debug-iphonesimulator/IntelliDeploy.app
xcrun simctl install booted frontend/.mobile-auth-derived/Build/Products/Debug-iphonesimulator/IntelliDeploy.app
xcrun simctl launch --console-pty booted cn.elliotttzhang.intellideploy
```

Expected: generated manifest contains UIScene, cold launch reaches login, deep link `intellideploy://login` returns to the app, no scene refusal, and no inspected duplicate RCTSwiftUI definitions. If Xcode/iOS 27 is unavailable, record these device steps `NOT_RUN`; unit/prebuild verification may still pass.

- [ ] **Step 6: Commit tracked generation inputs only**

```bash
git add frontend/plugins/withIntelliDeployIOS.js frontend/scripts/inspect-ios-runtime-linkage.mjs frontend/tests/iosRuntimeLinkage.test.ts frontend/app.config.js frontend/scripts/ios-scene-lifecycle-patch.mjs frontend/tests/iosSceneLifecycle.test.ts
git commit -m "fix(ios): generate scene lifecycle and consistent linkage"
```

### Task 7: Add Shared Settings and Readable Privacy Routes

**Files:**
- Create: `frontend/screens/settings/SettingsScreen.tsx`
- Create: `frontend/screens/legal/PrivacyScreen.tsx`
- Create: `frontend/app/settings.tsx`
- Create: `frontend/app/privacy.tsx`
- Create: `frontend/e2e/mobile-settings-privacy.spec.ts`
- Modify: `frontend/app/_layout.tsx`
- Modify: `frontend/screens/login/LoginScreen.tsx`
- Modify: `frontend/features/store/StoreScreen.tsx`

**Interfaces:** Produces `/settings` and `/privacy`. Settings reads current account/quota and links only to supported routes; it never touches kubeconfig.

- [ ] **Step 1: Write route behavior RED**

```ts
test('login and store settings open the same supported account panel', async ({page}) => {
  await authenticate(page); await page.goto('/login');
  await page.getByRole('button',{name:'设置'}).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByText('额度与用量')).toBeVisible();
  await expect(page.getByText(/kubeconfig|密钥配置/i)).toHaveCount(0);
});
```

Add privacy open/close, long-text scroll, safe-area close target, `/billing` navigation, authenticated/anonymous state, and logout clearing both token modes.

- [ ] **Step 2: Run RED**

Run: `npm --workspace frontend run test:e2e:mobile -- mobile-settings-privacy.spec.ts`

Expected: FAIL because settings is an alert/disabled and privacy is plain text.

- [ ] **Step 3: Implement glass-card routes using existing components**

Use `AppBackground`, `GlassCard`, `CircleAction`, `Action`, `ErrorState`, and current typography. Settings calls `authAPI.getMe()` and `phase1Api.getBalance()` only when authenticated; anonymous users see “登录后查看账号与额度”. Privacy is static product/legal copy with an explicit back/close control and no agreement checkbox side effect.

```tsx
<GlassCard style={styles.card}>
  <Text accessibilityRole="header">账号与设置</Text>
  <Text>{user ? `当前账号：${user.username}` : '登录后查看账号与额度'}</Text>
  {user && <Action label="额度与用量" onPress={() => router.push('/billing')} />}
  <Action label="隐私协议" onPress={() => router.push('/privacy')} />
  {user && <Action label="退出登录" onPress={() => void logout()} />}
</GlassCard>
```

- [ ] **Step 4: Wire all scoped settings/privacy controls**

Login settings and store settings both push `/settings`; the underlined privacy text is its own 44pt Pressable pushing `/privacy`, while the checkbox remains independently operable. Keep the existing Figma art as `pointerEvents="none"` behind hit targets.

- [ ] **Step 5: Run GREEN**

Run: `npm --workspace frontend run test:e2e:mobile -- mobile-settings-privacy.spec.ts mobile-login.spec.ts mobile-store-controls.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/screens/settings frontend/screens/legal frontend/app/settings.tsx frontend/app/privacy.tsx frontend/app/_layout.tsx frontend/screens/login/LoginScreen.tsx frontend/features/store/StoreScreen.tsx frontend/e2e/mobile-settings-privacy.spec.ts
git commit -m "feat(mobile): add settings and privacy routes"
```

### Task 8: Make Store Categories and Filters Change Real Results

**Files:**
- Modify: `frontend/features/store/publicationViewModel.ts`
- Modify: `frontend/features/store/StoreScreen.tsx`
- Modify: `frontend/tests/publicationViewModel.test.ts`
- Modify: `frontend/e2e/mobile-store-controls.spec.ts`

**Interfaces:** Produces loaded-page facets from real `PublicationResponse.features` and `available`, with `all`, clear, selection, empty state, and explicit loaded-range copy. Adds no backend endpoint.

- [ ] **Step 1: Write filtering RED**

```ts
test('filters loaded publications by real feature and availability', () => {
  const state = filterStorePublications(items, {query:'', feature:'知识库', availability:'available'});
  expect(state.map(item => item.id)).toEqual(['knowledge-running']);
  expect(storeFacets(items)).toEqual(['知识库','效率']);
});
```

E2E clicks category and filter controls, confirms cards change, clears selection, confirms all loaded cards return, and verifies a no-result state with a clear button.

- [ ] **Step 2: Run RED**

Run: `npm --workspace frontend test -- --run tests/publicationViewModel.test.ts && npm --workspace frontend run test:e2e:mobile -- mobile-store-controls.spec.ts`

Expected: FAIL because category/filter controls are disabled or visual-only.

- [ ] **Step 3: Implement pure facet/filter functions**

```ts
export type StoreFilter={query:string;feature:string|null;availability:'all'|'available'|'unavailable'};
export const storeFacets=(items:readonly Publication[]) =>
  [...new Set(items.flatMap(item=>item.features.map(value=>value.trim())).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
export const filterStorePublications=(items:readonly Publication[], filter:StoreFilter) => items.filter(item =>
  (!filter.feature || item.features.includes(filter.feature)) &&
  (filter.availability==='all' || item.available===(filter.availability==='available')) &&
  filterLoadedPublications([item],filter.query).length===1);
```

- [ ] **Step 4: Wire the existing source controls to a closable glass panel**

Show “全部”, real features, “可使用/暂不可用”, selected state, “清空”, and “仅筛选当前已加载的公开应用”. Loading more recomputes facets without clearing valid selections; if a selected feature disappears, reset it to all. Do not display counts.

- [ ] **Step 5: Run GREEN**

Run: `npm --workspace frontend test -- --run tests/publicationViewModel.test.ts && npm --workspace frontend run test:e2e:mobile -- mobile-store-controls.spec.ts`

Expected: PASS at 320/375/430 widths.

- [ ] **Step 6: Commit**

```bash
git add frontend/features/store/publicationViewModel.ts frontend/features/store/StoreScreen.tsx frontend/tests/publicationViewModel.test.ts frontend/e2e/mobile-store-controls.spec.ts
git commit -m "feat(mobile): activate store filters"
```

### Task 9: Add Server-Scoped Community Search and a Truthful Latest-Ten View

**Files:**
- Modify: `backend/app/community/service.py`
- Modify: `backend/app/community/router.py`
- Modify: `tests/phase1/test_community_posts.py`
- Modify generated: `packages/api-client/openapi.json`
- Modify generated: `packages/api-client/src/generated.ts`
- Modify: `packages/api-client/src/client.ts`
- Modify: `packages/api-client/tests/client.test.ts`
- Modify: `frontend/features/community/useCommunityPosts.ts`
- Modify: `frontend/features/community/DiscoveryCard.tsx`
- Modify: `frontend/screens/community/CommunityScreen.tsx`
- Modify: `frontend/e2e/mobile-community.spec.ts`

**Interfaces:** Extends `GET /api/community/posts?q=&cursor=&limit=` with title/body/author search and stable pagination. Top opens a latest-ten panel and never claims heat ranking.

- [ ] **Step 1: Write backend and UI RED tests**

```python
def test_post_search_matches_title_body_or_author_with_stable_paging(post_client, pg_session, author):
    stamp = datetime(2026, 11, 18, tzinfo=timezone.utc)
    author_hit = User(username='机器人作者', email='robot@test', hashed_password='hash')
    pg_session.add(author_hit); pg_session.flush()
    pg_session.add_all([
        CommunityPost(id='title-hit', author_id=author.id, title='机器人', body='正文', created_at=stamp+timedelta(seconds=2)),
        CommunityPost(id='body-hit', author_id=author.id, title='标题', body='机器人正文', created_at=stamp+timedelta(seconds=1)),
        CommunityPost(id='author-hit', author_id=author_hit.id, title='标题', body='正文', created_at=stamp),
    ])
    pg_session.flush()
    result = post_client.get('/api/community/posts', params={'q':'机器人','limit':10}).json()
    assert [item['id'] for item in result['items']] == ['title-hit','body-hit','author-hit']
    assert result['next_cursor'] is None
```

E2E clicks search, enters a query, asserts the request contains `q`, sees only server results, clears back to the normal feed, opens top, and reads “最新十条 · 按发布时间排列，非热度排名”.

- [ ] **Step 2: Run RED**

Run: `PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_community_posts.py -q && npm --workspace frontend run test:e2e:mobile -- mobile-community.spec.ts`

Expected: FAIL because `q` is ignored and source controls are disabled.

- [ ] **Step 3: Implement bounded server search**

Trim `q`, reject values longer than 100 characters, and filter `CommunityPost.title`, `body`, or joined `User.username` with escaped case-insensitive contains. Preserve the existing `(created_at, id)` cursor ordering and `limit<=100`; never fetch unbounded pages.

```python
if q:
    term = q.strip()
    if len(term) > 100:
        raise HTTPException(422, {'code':'INVALID_REQUEST','message':'搜索词过长','retryable':False})
    escaped = term.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
    pattern = f'%{escaped}%'
    query = query.where(or_(CommunityPost.title.ilike(pattern, escape='\\'),
                            CommunityPost.body.ilike(pattern, escape='\\'),
                            User.username.ilike(pattern, escape='\\')))
```

- [ ] **Step 4: Regenerate the client and wire cancellable search**

Run `npm run api:generate`, add `listCommunityPosts(cursor, query, limit)` to the wrapper, and extend `useCommunityPosts` with an epoch-keyed query. Old responses must fail the epoch check before state writes. `CommunitySourceControls` receives real `onTop`, `onSearch`, `onNotifications` callbacks instead of owning disabled handlers.

- [ ] **Step 5: Run GREEN**

Run:

```bash
PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_community_posts.py -q
npm --workspace @intellideploy/api-client test
npm --workspace frontend run test:e2e:mobile -- mobile-community.spec.ts
npm --workspace frontend run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/app/community packages/api-client frontend/features/community frontend/screens/community/CommunityScreen.tsx frontend/e2e/mobile-community.spec.ts tests/phase1/test_community_posts.py
git commit -m "feat(community): add bounded post search"
```

### Task 10: Build an Account-Isolated Task Notification View

**Files:**
- Create: `frontend/features/notifications/taskNotifications.ts`
- Create: `frontend/features/notifications/useTaskNotifications.ts`
- Create: `frontend/screens/notifications/NotificationsScreen.tsx`
- Create: `frontend/app/notifications.tsx`
- Create: `frontend/tests/taskNotifications.test.ts`
- Create: `frontend/e2e/mobile-notifications.spec.ts`
- Modify: `frontend/app/_layout.tsx`
- Modify: `frontend/screens/community/CommunityScreen.tsx`

**Interfaces:** Consumes existing `listMyApps` and `getApp` only. Produces notifications keyed by `userId:jobId:eventCursor:status`, ordered by actual `updated_at` and ID, with per-user read markers.

- [ ] **Step 1: Write pure/account-switch RED tests**

```ts
test('notifications sort real job snapshots and isolate read markers', () => {
  const job={app_id:'a',kind:'GENERATE' as const,status:'RUNNING' as const,phase:'building',event_cursor:0,
    question:null,usage_units:0,result:null,error:null,created_at:'2026-11-18T08:00:00Z',updated_at:'2026-11-18T08:00:00Z'};
  const rows=toTaskNotifications(1,[{appId:'a',appName:'A',job:{...job,id:'j2',event_cursor:4,updated_at:'2026-11-18T10:00:00Z'}},
    {appId:'b',appName:'B',job:{...job,app_id:'b',id:'j1',event_cursor:2,updated_at:'2026-11-18T09:00:00Z'}}]);
  expect(rows.map(row=>row.key)).toEqual(['1:j2:4:RUNNING','1:j1:2:RUNNING']);
  expect(notificationStorageKey(1)).not.toBe(notificationStorageKey(2));
});
```

E2E delays account A detail responses, switches to account B, and asserts no A row or read marker appears after B is active.

- [ ] **Step 2: Run RED**

Run: `npm --workspace frontend test -- --run tests/taskNotifications.test.ts && npm --workspace frontend run test:e2e:mobile -- mobile-notifications.spec.ts`

Expected: FAIL because the modules/routes do not exist.

- [ ] **Step 3: Derive notifications from existing owned data**

Page through `listMyApps` only to its returned cursors with a hard cap of 100 apps, then fetch details with an `AbortController` and maximum concurrency 4. Include `latest_job` only; do not include conversation content. Status copy is derived from existing job status/phase. Persist a set of read keys under `intellideploy:${userId}:task-notification-read`.

- [ ] **Step 4: Implement focus/auth epochs and the screen**

On focus, capture token and `/auth/me` user ID. On blur, logout, or token change: abort requests, increment epoch, clear in-memory rows/read set, and ignore late promises. The screen shows loading, retry, “暂无任务更新”, rows linking to `/app-detail/[id]`, and an explicit “仅显示当前账号已有任务状态，不是评论、点赞或系统推送”. No badge count is added.

```ts
const refresh=useCallback(async()=>{
  const request=++epoch.current; controller.current?.abort(); controller.current=new AbortController();
  setRows([]); setRead(new Set());
  const user=(await authAPI.getMe()).data;
  const next=await readOwnedTaskNotifications(user.id,controller.current.signal);
  if(request===epoch.current)setRows(next);
},[]);
useEffect(()=>authAPI.subscribe(()=>{++epoch.current;controller.current?.abort();setRows([]);setRead(new Set());}),[]);
```

- [ ] **Step 5: Run GREEN**

Run: `npm --workspace frontend test -- --run tests/taskNotifications.test.ts && npm --workspace frontend run test:e2e:mobile -- mobile-notifications.spec.ts mobile-community.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/features/notifications frontend/screens/notifications frontend/app/notifications.tsx frontend/app/_layout.tsx frontend/screens/community/CommunityScreen.tsx frontend/tests/taskNotifications.test.ts frontend/e2e/mobile-notifications.spec.ts
git commit -m "feat(mobile): show owned task updates"
```

### Task 11: Activate Safe Public Sharing and Product Actions

**Files:**
- Create: `frontend/services/publicShare.ts`
- Create: `frontend/tests/publicShare.test.ts`
- Modify: `frontend/screens/community/CommunityScreen.tsx`
- Modify: `frontend/features/store/StoreRankingScreen.tsx`
- Modify: `frontend/features/products/LibraryScreen.tsx`
- Modify: `frontend/features/products/ProductList.tsx`
- Modify: `frontend/e2e/mobile-community.spec.ts`
- Modify: `frontend/e2e/mobile-store-controls.spec.ts`
- Modify: `frontend/e2e/mobile-products.spec.ts`

**Interfaces:** Produces `sharePublicTarget`. Community and ranking share only their public route; favorites/recent rows share only the selected public publication. Private `/app-gallery` keeps its existing category/action menu and does not gain a private-app share.

- [ ] **Step 1: Write adapter and screen RED tests**

```ts
test('publication share contains a public deep link and no credentials', async () => {
  nativeShare.mockResolvedValue({action:Share.sharedAction});
  expect(await sharePublicTarget({kind:'publication',publicationId:'pub/1',title:'公开应用'})).toBe('shared');
  const payload=nativeShare.mock.calls[0][0];
  expect(payload.url).toContain('/community/pub%2F1');
  expect(JSON.stringify(payload)).not.toMatch(/token|favorite|Bearer/i);
});
```

Add dismissed, rejected, unsupported-browser, missing-publication-ID, community/ranking header, and library-row cases.

- [ ] **Step 2: Run RED**

Run: `npm --workspace frontend test -- --run tests/publicShare.test.ts`

Expected: FAIL because the adapter does not exist.

- [ ] **Step 3: Implement the platform adapter with explicit outcomes**

Use React Native `Share.share`, already provided by the platform. On Web, use `navigator.share` when available; otherwise return `unsupported` and let the screen show “当前浏览器不支持系统分享”. Encode publication IDs, use `Linking.createURL`, and never append token/query auth data.

```ts
export async function sharePublicTarget(target:PublicShareTarget):Promise<PublicShareResult>{
  const path=target.kind==='publication'&&target.publicationId
    ? `/community/${encodeURIComponent(target.publicationId)}` : '/community';
  const url=Linking.createURL(path);
  try {
    const result=await Share.share({title:target.title,message:target.title,url});
    return result.action===Share.dismissedAction?'dismissed':'shared';
  } catch (cause) {
    if(Platform.OS==='web'&&cause instanceof Error&&/not supported/i.test(cause.message))return 'unsupported';
    throw cause;
  }
}
```

- [ ] **Step 4: Wire truthful actions**

Enable community and ranking header share buttons. Add an optional 44pt “分享公开入口” control to `ProductList`; pass it only from favorites/recent `LibraryScreen`. Dismissal closes the sheet without success copy; errors show retryable inline feedback. `AppGalleryScreen` continues using the source share-shaped control as its real product-category/action menu.

- [ ] **Step 5: Run GREEN**

Run:

```bash
npm --workspace frontend test -- --run tests/publicShare.test.ts
npm --workspace frontend run test:e2e:mobile -- mobile-community.spec.ts mobile-store-controls.spec.ts mobile-products.spec.ts
npm --workspace frontend run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/services/publicShare.ts frontend/tests/publicShare.test.ts frontend/screens/community/CommunityScreen.tsx frontend/features/store/StoreRankingScreen.tsx frontend/features/products/LibraryScreen.tsx frontend/features/products/ProductList.tsx frontend/e2e/mobile-community.spec.ts frontend/e2e/mobile-store-controls.spec.ts frontend/e2e/mobile-products.spec.ts
git commit -m "feat(mobile): share public destinations safely"
```

### Task 12: Run Focused Acceptance and Record External Gaps

**Files:**
- Create: `docs/superpowers/handoffs/2026-11-18-mobile-p0-p1-auth-interactions-acceptance.md`
- Modify only if a focused test exposes a regression: files owned by Tasks 1–11

**Interfaces:** Consumes every prior deliverable. Produces a command/evidence matrix with `PASS`, `FAIL`, or `NOT_RUN`; it does not change product contracts.

- [ ] **Step 1: Freeze the acceptance checklist before running it**

The record must contain rows for email create/reuse, phone normalization/create/reuse, legacy username/email login, wrong/inactive/concurrent behavior, one grant, safe next, memory/persistent/logout, recovery expiry/attempt/single-use/token revocation/provider unavailable, duplicate-key absence, privacy/settings, store filters, community search/latest-ten/notifications, share outcomes, 320/375/430/short-screen/keyboard, iOS prebuild/build/install/cold-launch/deep-link/linkage, Android device, and real recovery delivery.

- [ ] **Step 2: Run backend/auth checks against the dedicated test database**

```bash
PYTHONPATH=backend .venv/bin/python -m pytest \
  tests/phase1/test_auth_identifiers.py \
  tests/phase1/test_unified_auth.py \
  tests/phase1/test_password_recovery.py \
  tests/phase1/test_community_posts.py \
  tests/phase1/test_migrations.py \
  tests/phase1/test_apps_api.py -q
```

Expected: PASS. Do not run a remote migration.

- [ ] **Step 3: Run generated-client and focused mobile checks**

```bash
npm --workspace @intellideploy/api-client test
npm --workspace frontend test -- --run \
  tests/authStorage.test.ts tests/passwordRecovery.test.tsx tests/taskNotifications.test.ts \
  tests/publicShare.test.ts tests/publicationViewModel.test.ts tests/iosSceneLifecycle.test.ts tests/iosRuntimeLinkage.test.ts
npm --workspace frontend run typecheck
npm --workspace frontend run test:e2e:mobile -- \
  mobile-login.spec.ts mobile-settings-privacy.spec.ts mobile-store-controls.spec.ts \
  mobile-community.spec.ts mobile-notifications.spec.ts mobile-products.spec.ts
npm --workspace frontend exec -- expo export --platform all --output-dir dist-mobile-auth
```

Expected: PASS. This intentionally excludes unrelated Web/full backend/visual suites.

- [ ] **Step 4: Perform native proof, not only compilation**

Repeat Task 6 prebuild/build/install/launch/linkage commands. In the simulator, exercise login, home, back, settings, privacy, store filter, community search/notifications, share cancellation, keyboard submission, and deep-link return. Capture `simctl spawn booted log show --last 10m` filtered for the bundle ID, scene refusal, duplicate classes, and fatal exceptions.

- [ ] **Step 5: Write the acceptance record with honest statuses**

Mark local deterministic checks and observed simulator interactions `PASS` only with command/log/screenshot paths. Mark real SMTP/SMS delivery and Android device interaction `NOT_RUN` unless the user separately supplied and confirmed those environments. Keep `release_ready=false`; local migration tests and simulator results are not production rollout authorization.

- [ ] **Step 6: Check scope, commit, and hand off**

```bash
git diff --check
git diff --name-only "$(cat .superpowers/sdd/2026-11-18-mobile-p0-p1-auth-interactions/baseline.txt)" HEAD
git status --short
git add docs/superpowers/handoffs/2026-11-18-mobile-p0-p1-auth-interactions-acceptance.md
git commit -m "docs: record mobile auth interaction acceptance"
```

Expected diff scope: auth backend/migration/generated client and scoped `frontend/` files only, plus this spec/plan/acceptance family. No Web, deployment, billing semantics, user WIP, ignored native builds, or production configuration is included.


## Inline execution record — 2026-11-18

Implementation and final local evidence are recorded in `docs/superpowers/handoffs/2026-11-18-mobile-p0-p1-auth-interactions-acceptance.md`. All twelve Task deliverables have local implementation/evidence; the named external checks remain explicitly NOT_RUN.

Implementation adjustments after inspecting live code/runtime:

- Task 5's repeated key was in `FigmaGeometry` non-contiguous effect groups, not `FigmaTree` children. Only the actual key generator was changed.
- Recovery screen behavior is tested through `mobile-auth-interactions.spec.ts`; settings/privacy and notification/share tests exercise real mounted screens through Playwright. New pure tests are `storeFilters.test.ts`, `taskNotifications.test.ts`, `publicShare.test.ts`, and `authTransport.test.ts`.
- Native cold launch additionally needed `frontend/native/IOSViewScreenshotService.mm`, mapped by the config plugin into the generated Skia Pod. It fixes legacy UIManager lookup under Fabric while preserving upstream UIKit rasterization. Source snapshot readiness, auth bootstrap guarding, foreground cache refresh, and initial scene URL arguments were checked in this lane.
- The controlled available simulator was iPhone 17 on iOS 27.0, rather than the example iPhone 18 Pro. Existing Figma/performance baselines were not rewritten or relabeled.
- Shared frontend Tasks 5–11 are committed together to keep their route/API imports concrete in one integrated change. Backend/schema/session commits remain separate. No remote push or deployment is included.
- Real SMTP/SMS delivery, Android device actions, native keyboard/touch, and deep-link system confirmation are NOT_RUN; do not infer their result from build/export/browser tests.
