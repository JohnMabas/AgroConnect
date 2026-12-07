# AgroConnect Cooperative Upgrade — Phase 2

## Overview

Phase 2 delivers a complete cooperative registration, verification and admin approval system.

## Status flow

```
pending → under_review → more_info_required ⇄ resubmitted → approved
                       ↘ rejected
approved → suspended → approved (reactivated)
```

## New API endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `PUT` | `/api/cooperatives/me/:id` | Bearer (owner) | Update draft or pending application |
| `POST` | `/api/cooperatives/me/resubmit` | Bearer (owner) | Resubmit after more_info_required |
| `POST` | `/api/cooperatives/me/documents` | Bearer (owner) | Upload verification document |
| `GET` | `/api/cooperatives/:id/documents` | Bearer (owner/admin) | List documents |
| `GET` | `/api/cooperatives/:id/documents/:docId/download` | Bearer (owner/admin) | Download private document |
| `GET` | `/api/cooperatives/:id/history` | Bearer (owner/admin) | Full audit history |
| `PATCH` | `/api/cooperatives/admin/:id/under-review` | Bearer (admin) | Mark application under review |
| `PATCH` | `/api/cooperatives/admin/:id/request-info` | Bearer (admin) | Request more information |
| `PATCH` | `/api/cooperatives/admin/:id/reactivate` | Bearer (admin) | Reactivate suspended cooperative |

Existing endpoints updated:
- `GET /api/cooperatives/admin/review` now accepts `search`, `state`, `page`, `limit` query params
- `POST /api/cooperatives` and `PUT /api/cooperatives/me/:id` accept all Phase 2 fields

## Document storage

Verification documents are stored privately using the existing
`VERIFICATION_DOCUMENT_STORAGE_PATH` facility. Files are magic-byte
validated on the backend and never served from public static paths.
Downloads go through the authenticated `/download` endpoint.

## Migrations

Apply with `npm run db:migrate` from the `backend` directory:

- `20261205000001-upgrade-cooperative-profiles` — 22 new columns on `cooperative_profiles`
- `20261205000002-create-cooperative-review-history` — immutable audit log table

## New frontend pages

| Route | Description |
|-------|-------------|
| `/cooperatives/register` | Full 5-section registration and update form |
| `/cooperatives/application` | Application status tracking and history |
| `/admin/cooperatives` | Admin dashboard with counts, search, all actions |
| `/admin/cooperatives/[id]` | Admin cooperative detail and document review page |
