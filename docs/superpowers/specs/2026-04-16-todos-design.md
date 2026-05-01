# Todos — Design Spec

- **Feature**: `/todos` route — content-work kanban for the `thread` workspace
- **Date**: 2026-04-16
- **Status**: Design approved by user; pending implementation plan
- **Approach**: Next.js 16 API Route proxy (BFF) + bkend.ai BaaS + single-user

---

## 1. Scope and Decisions

### Confirmed during brainstorming

| # | Decision | Choice |
|---|---|---|
| Q1 | Standalone vs integrated | Integrated as `/todos` route in existing `thread` Next.js project |
| Q2 | Purpose | Content-work todos connected to the existing tools (`/hospital-blog`, `/shortform-studio`, `/threads`) |
| Q3 | Source of todos | Manual + auto-pushed from tools (later) + deep-link back to source tool |
| Q4 | Storage | Cloud (sync across devices) |
| Q5 | Cloud provider | bkend.ai (BaaS — DB + Auth) |
| Q6 | Layout | Source-tool grouping + Kanban — combined |
| Q7 | Combination form | Kanban 3-column + tool filter chips on top + tool icon on cards (BC-1) |
| Q8 | MVP feature set | "Standard" — title, status, source, due_date, artifact_url, description, priority, due-date colour badge |
| Q9 | Integration depth for v1 | I-1 — schema-ready metadata only; auto-push deferred to v2/v3 |
| Approach | FE↔BE wiring | B — Next.js API route proxy + client SWR fetching |

### Single-user assumption (MVP)

- One bkend.ai account = one user. No sharing, RLS, RBAC, mentions, comments.
- Auth is "lock the door" only.
- Multi-device sync is the only reason cloud is used.

### Out of scope for MVP (deliberate YAGNI)

- Tags, subtasks, recurring, browser notifications (Q8 "Standard" excludes these).
- Auto-push from tools (deferred to v2 — schema is ready).
- Bulk operations, soft-delete / trash, search, pagination.
- Mobile-optimised UI (desktop-first; basic responsive only).
- E2E tests in MVP (added in v2 for one critical flow).

---

## 2. Architecture

### Code layout

```
app/
├── todos/
│   ├── page.tsx                  # Server component — auth check, redirect to /login if absent
│   ├── components/
│   │   ├── Board.tsx             # Client — SWR fetch, DnD context, renders 3 columns
│   │   ├── Column.tsx            # Single kanban column
│   │   ├── Card.tsx              # Single todo card (drag handle, click → editor)
│   │   ├── ToolFilter.tsx        # Top filter chips
│   │   ├── TodoEditor.tsx        # Right slide-over panel — create/edit
│   │   ├── DueBadge.tsx          # Due-date colour pill
│   │   └── ToolIcon.tsx          # Source-tool icon
│   └── login/
│       └── page.tsx              # Magic-link email form
└── api/
    ├── auth/
    │   ├── login/route.ts        # POST — request magic link
    │   ├── callback/route.ts     # GET — set cookie, redirect to /todos
    │   ├── logout/route.ts       # POST — clear cookie
    │   └── me/route.ts           # GET — current session user
    └── todos/
        ├── route.ts              # GET (list), POST (create)
        ├── [id]/route.ts         # PATCH, DELETE
        └── reorder/route.ts      # POST — persist drag result

lib/
├── bkend.ts                      # bkend.ai client wrapper — token from cookie, single source
├── sort-order.ts                 # Pure: next sort_order, rebalance trigger
├── due-badge.ts                  # Pure: due_date → colour
└── types/todo.ts                 # Shared types + zod schemas: Todo, TodoStatus, SourceTool, Priority
```

### Dependencies to add

- `@dnd-kit/core` + `@dnd-kit/sortable` — drag-and-drop (React 19 compatible)
- `swr` — list fetching, cache, optimistic updates
- `zod` — request/response validation
- bkend.ai SDK (server-side only — never bundled to client)

### Data flow (per request)

```
Browser  ─fetch─▶  /api/todos*  ─▶  lib/bkend.ts  ─▶  bkend.ai
   ▲                  │                                 │
   └── SWR cache ◀────┴────── JSON ◀───────────────────┘
```

### Auth flow

```
/login  ─POST email─▶  /api/auth/login  ─▶  bkend.ai magic link sent
                                                    │
User clicks email link  ─▶  /api/auth/callback?token=…
                                                    │
                          Set HttpOnly cookie + redirect → /todos
```

- Token: HttpOnly + Secure + SameSite=Lax. Never accessible to client JS.
- 401 from any `/api/todos*` → client fetcher redirects to `/login` and clears SWR cache.
- Cross-tab logout: `BroadcastChannel("auth")` notifies other tabs → forced refresh.

---

## 3. Data Schema

### `todos` table (bkend.ai)

| Column | Type | Required | Notes |
|---|---|---|---|
| `id` | string (UUID) | yes | bkend.ai auto |
| `user_id` | string | yes | bkend.ai authed user |
| `title` | string (≤200) | yes | rejected if empty/whitespace-only or >200 chars |
| `description` | text | no | free-form memo |
| `status` | enum | yes | `todo` \| `doing` \| `done` (default `todo`) |
| `priority` | enum | yes | `high` \| `normal` \| `low` (default `normal`) |
| `source_tool` | enum | yes | `manual` \| `hospital-blog` \| `shortform` \| `threads` (default `manual`) |
| `artifact_url` | string | no | shows "Open original" button on card |
| `due_date` | date (ISO `YYYY-MM-DD`) | no | date only, no time |
| `sort_order` | integer | yes | within-column ordering (see §3.2) |
| `completed_at` | timestamp | no | auto-filled on transition to `done`, cleared when leaving |
| `created_at` | timestamp | yes | bkend.ai auto |
| `updated_at` | timestamp | yes | bkend.ai auto |

### Indexes

- `(user_id, status, sort_order)` — kanban column fetch
- `(user_id, source_tool)` — tool filter
- `(user_id, due_date)` — due-date sorting and badge

### `sort_order` policy

- New card: `max(sort_order in column) + 1024`.
- Drag: average of neighbours' `sort_order`. If gap < 1, rebalance the entire column to `1024, 2048, …` in a single transaction. Rare.
- 1024 spacing keeps almost all drags as a single-row update.

### Status transitions

- `todo → doing → done` is the natural direction.
- All reverse transitions allowed.
- `→ done` sets `completed_at = now()`. Any `done →` other clears it.

### Due-date badge mapping (UI-only; DB stores only `due_date`)

| Condition | Badge |
|---|---|
| null | none |
| past | red |
| today | orange |
| within 7 days | grey |
| later | none |

---

## 4. API Surface

All routes:
- Read auth token from HttpOnly cookie via `lib/bkend.ts`.
- Validate input with zod schemas in `lib/types/todo.ts`.
- Verify `userId === todo.user_id` server-side, even though single-user.

### Auth

| Method | Path | Body / Query | Response |
|---|---|---|---|
| POST | `/api/auth/login` | `{email}` | `204` (link sent) or `400` |
| GET | `/api/auth/callback` | `?token=…` | `302 → /todos` (sets cookie), or `302 → /login?error=expired` |
| POST | `/api/auth/logout` | — | `204` (cookie cleared) |
| GET | `/api/auth/me` | — | `200 {data: {email}}` or `401` |

### Todos

| Method | Path | Body / Query | Response |
|---|---|---|---|
| GET | `/api/todos` | `?source=hospital-blog` (optional) | `200 {data: Todo[]}` |
| POST | `/api/todos` | `{title, status?, priority?, source_tool?, artifact_url?, due_date?, description?}` | `200 {data: Todo}`, server fills `sort_order = max+1024` and `user_id` |
| PATCH | `/api/todos/[id]` | partial fields | `200 {data: Todo}`, server sets `completed_at` if status flips to/from `done` |
| DELETE | `/api/todos/[id]` | — | `204` (idempotent — already-deleted returns 204 too) |
| POST | `/api/todos/reorder` | `{id, status, sort_order}` | `200 {data: Todo}` |

### Response envelope

- Success: `{data: …}` (or empty body for 204)
- Error: `{error: {code, message, field?}}`

### Error codes

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | zod failure (includes `field`) |
| 401 | `UNAUTHENTICATED` | no/invalid cookie |
| 404 | `NOT_FOUND` | id absent or belongs to another user (no info leak) |
| 502 | `UPSTREAM_ERROR` | bkend.ai 5xx or timeout (5s) |

### Client fetching (SWR)

- `useSWR('/api/todos', fetcher)` — main board
- `useSWR('/api/auth/me', fetcher)` — header user display
- After mutate: `mutate('/api/todos')` to revalidate
- Drag/check: `mutate(updater, {revalidate: false, optimisticData})`

---

## 5. UI Components

### Component contract

| Component | Inputs | Outputs / Side effects | Depends on |
|---|---|---|---|
| `Board` | — | DnD context, renders 3 `Column`s | SWR `/api/todos`, `ToolFilter` state |
| `Column` | `status`, `todos[]` | Drop zone, lists `Card`s | `Card` |
| `Card` | `todo` | Draggable. Click → opens `TodoEditor` | `DueBadge`, `ToolIcon` |
| `ToolFilter` | `value`, `onChange` | Chip row | (none) |
| `TodoEditor` | `mode: "create" \| "edit"`, `todo?` | POST/PATCH; mutate SWR | (none) |
| `DueBadge` | `due_date?` | `<span>` with colour class | (pure) |
| `ToolIcon` | `source` | `<svg>` | (pure) |

### Skeleton (desktop)

```
┌──────────────────────────────────────────────────┐
│ /todos                          [📧 me]  [+ 새 할일] │
│ [전체] [📝 Blog] [🎬 Shorts] [🧵 Threads] [✍️]    │
├───────────────┬───────────────┬──────────────────┤
│  To do        │  Doing        │  Done            │
│  ┌──────────┐ │  ┌──────────┐ │  ┌──────────┐    │
│  │ ☐ 📝 라식│ │  │ ☐ 📝임플│ │  │ ☑ 🧵 B   │    │
│  │ 🟠 오늘  │ │  │          │ │  │ (회색)   │    │
│  └──────────┘ │  └──────────┘ │  └──────────┘    │
└───────────────┴───────────────┴──────────────────┘
```

### Interactions

- **Click card** → right slide-over `TodoEditor` (edit). Close: ESC, X, outside click.
- **+ 새 할일** → slide-over (create). Defaults: `status=todo`, `priority=normal`, `source_tool=manual`.
- **Card checkbox** → if not `done`, set `done` (and `completed_at=now()`). If already `done`, revert to `todo` (and clear `completed_at`). Optimistic update. (Chosen over "return to previous status" because we don't persist prior-status; `todo` is the least-surprising default.)
- **Drag → other column** → status + `sort_order` change → POST `/api/todos/reorder`.
- **Drag → same column, different position** → `sort_order` only.
- **Filter chip** → client-side filter on SWR data + URL query `?source=…` for refresh persistence.

### Empty / loading / error states

- First load → 3 column skeletons.
- Empty board → "할일 없음. + 새 할일로 시작하세요."
- Fetch fail → red banner above board with retry.
- Drag fail (4xx/5xx) → snap card back + toast.

### Accessibility

- Keyboard drag: `@dnd-kit` `KeyboardSensor` (space to grab, arrows to move).
- Buttons have `aria-label`.
- Slide-over uses `role=dialog` + focus trap.

### Responsive

- Desktop-first.
- ≤ 768px: columns become horizontally scrolling, single-column visible. Basic CSS only — no native-feel mobile UI in MVP.

---

## 6. Error Handling and Edge Cases

### Network / server

- bkend.ai 5xx → API returns `502 UPSTREAM_ERROR` → toast + retry.
- Timeout (server ≥ 5s) → `AbortController` cancels → same `502`.
- Client offline → SWR `onError` → top banner "연결 끊김. 자동 재시도 중…". Auto-fetch on recovery.

### Auth

- Token expired (401) → fetcher redirects to `/login` and clears SWR cache.
- Logout in another tab → `BroadcastChannel("auth")` → other tabs force-refresh.
- Magic link expired/invalid → callback rㄴㅇeturns `302 → /login?error=expired`.

### Concurrency / multi-tab

- Single user, only multi-tab can collide.
- Policy: **last-write-wins**. No ETag/version (over-engineered for MVP).
- PATCH receiving 404 → client revalidates SWR → card disappears naturally.
- Drag during another tab's add → SWR revalidate merges. Stable secondary sort: `(sort_order, created_at)`.

### Input validation

- Client: empty/whitespace-only `title` disables save. URL field lightweight check (`http://`/`https://`).
- Server: same checks repeated. >200 char `title` → reject `400` (no silent truncation).
- `due_date` in the past: allowed (overdue is a normal use case).

### Drag / reorder edges

- Drop into empty column → `sort_order = 1024`.
- Gap < 1 between neighbours → rebalance the whole column (`1024, 2048, …`) in one transaction. Rare.

### Data-loss prevention

- `TodoEditor` dirty close → `confirm("저장하지 않은 변경이 있습니다. 닫을까요?")`.
- Delete → confirm dialog. No trash/restore in MVP.

### Security

- Server always checks `userId === todo.user_id` — defence-in-depth even though single-user.
- Cookie: `HttpOnly`, `Secure`, `SameSite=Lax`.
- Magic-link token is single-use; bkend.ai rejects replay.

---

## 7. Testing Strategy

### Unit (Vitest)

- `lib/sort-order.ts` — next sort_order, rebalance trigger.
- `lib/due-badge.ts` — date → colour. Boundaries: yesterday, today, +6, +8, null.
- `lib/types/todo.ts` zod schemas — invalid enum / oversized title / bad URL → reject.

### API integration (Vitest + MSW)

bkend.ai mocked via MSW; route handlers invoked directly.

- `GET /api/todos` — auth required; returns own todos; 401 when missing.
- `POST /api/todos` — fills `sort_order`; 400 on validation fail.
- `PATCH /api/todos/[id]` — `→ done` fills `completed_at`. Other-user todo → 404 (no leak).
- `POST /api/todos/reorder` — both within-column and cross-column.
- `DELETE` — idempotent (already-deleted → 204).

### Component (Vitest + Testing Library)

- `<Card>` — due colour, tool icon, checkbox toggle.
- `<DueBadge>` — class mapping.
- `<TodoEditor>` — empty title disables save; dirty close confirm.
- `<ToolFilter>` — chip click → `onChange`, URL query sync (mocked `useSearchParams`).

### Deliberately skipped

- Playwright E2E — low ROI for MVP. Add 1 critical-path test in v2 (login → create → drag → complete).
- Live bkend.ai integration tests — flaky and rate-limited. MSW suffices.
- DnD interaction tests — `@dnd-kit` itself is tested; our responsibility ("did we call reorder with right args?") is covered by unit/integration.

### Manual checklist (pre-PR)

- [ ] Magic link → callback → board entry
- [ ] Create new todo (manual, all fields filled)
- [ ] Card drag to different column → reload preserves position
- [ ] Card reorder within column → reload preserves order
- [ ] Due-date colours: yesterday / today / tomorrow
- [ ] Tool filter chip → URL query → reload preserves filter
- [ ] Logout → `/login`; protected route → redirect
- [ ] Cross-tab logout → other tab force-refreshes
- [ ] Offline → banner → recovery auto-fetches

---

## 8. Open Items for Implementation Planning

These are NOT design questions (no further user decisions needed); they are notes for the implementation plan to resolve via Context7 + WebSearch verification per `CLAUDE.md`:

1. **Next.js 16 cookie API** — exact `cookies()` async/sync signature in v16; verify before writing route handlers.
2. **bkend.ai SDK shape** — exact method names for `findMany`, `create`, `update`, `delete`. Confirm magic-link auth endpoint.
3. **`@dnd-kit` v? + React 19** — confirm latest version compatible with React 19.2.
4. **bkend.ai MCP setup** — needs `claude mcp add bkend --transport http https://api.bkend.ai/mcp` before scaffolding.

---

## 9. Future (post-MVP) — explicitly deferred

| Version | Addition |
|---|---|
| v2 | "Add to Todos" button in `/hospital-blog`, `/shortform-studio`, `/threads` (Q9 → I-2) |
| v3 | Full auto-push from tool events (Q9 → I-3) |
| Later | Tags, subtasks, recurring, browser notifications (Q8 "Full") |
| Later | Mobile-optimised UI, PWA install |
| Later | E2E test for one critical user flow |
