# Vercel deployment hardening

This repository currently uses Prisma with SQLite. A local SQLite file is not a durable shared database for Vercel serverless functions: instances can be replaced, scaled independently, and do not share writable local storage.

## Required before production use

1. Provision a managed PostgreSQL database (for example, Neon or another provider supported by Prisma).
2. Change the Prisma datasource provider in `prisma/schema.prisma` from `sqlite` to `postgresql`.
3. Review and convert any SQLite-specific Prisma field types or defaults, then generate and commit a PostgreSQL migration from a development environment connected to a disposable database.
4. Set `DATABASE_URL` in Vercel Project Settings → Environment Variables for Production, Preview, and Development as appropriate. Keep credentials out of Git and client-side variables; do not prefix the connection string with `NEXT_PUBLIC_`.
5. Run the committed migrations as part of a controlled release process (for example, `prisma migrate deploy`). Do not use `prisma db push --accept-data-loss` in production.
6. Deploy and verify registration/login, session persistence, and data access across separate serverless invocations.

Do not switch the Prisma provider or fabricate a migration without the actual target database and a tested migration. Until this work is complete, do not rely on the deployed SQLite file for persistent user accounts or sessions.

## Email verification

Production registration is intentionally fail-closed until a private email delivery provider is integrated. Configure a provider (for example, Resend, Postmark, or SES), send the OTP server-side, and never include the OTP in the API response. Add delivery failure handling and expiry/attempt limits before re-enabling production registration.

## Remaining deployment checklist

- [ ] Configure a managed PostgreSQL database and Vercel `DATABASE_URL`.
- [ ] Commit and test PostgreSQL Prisma migrations.
- [ ] Integrate private OTP email delivery before enabling production registration.
- [ ] Add distributed rate limiting for public API routes; in-memory limits are not reliable across serverless instances.
- [ ] Decide whether file-processing/export endpoints require authenticated sessions. The current patch caps request sizes and spreadsheet dimensions but does not add authentication.
- [ ] Review Vercel Deployment Protection / SSO. Disable it for the public production domain if visitors should not need team SSO; keep preview deployments protected if desired.
- [ ] Run the production build and smoke-test upload, reprocess, export, registration, and login flows.
- [ ] Review Git history for any previously committed environment files. Deleting `.env` in this branch removes it from the current tree only; it does not rewrite prior commits. If actual credentials were ever committed, rotate them and use an approved history-rewrite process.
