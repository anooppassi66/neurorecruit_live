# Neurocruit community service

The API for **Technology Community**: technical posts, attachments, likes and dislikes, comments and replies, community profiles, follows, and preferred technologies. It runs on Express + Prisma with PostgreSQL, separately from the main API in `../server` (Express + MongoDB).

Sign-in still belongs to the main API. Each request carries the same `Authorization: Bearer <token>` that the main API issued. This service checks the token by calling the main API's `GET /api/auth/me`, and caches the answer for 5 minutes per token. If the main API can't be reached, this service answers 503.

The main API also calls this service. When a user deletes their account, it calls `DELETE /api/community/account` with that user's token, and this service deletes their profile, posts and files, comments, likes and follows. Set the main API's `COMMUNITY_API_URL` to this service's URL (default `http://localhost:5002`). If this service is down, account deletion fails and nothing is deleted.

## Run locally

Needs Node 20.19+, 22.12+ or 24+, and Docker.

```bash
cd community-service
cp .env.example .env        # PORT, DATABASE_URL, MAIN_API_URL
docker compose up -d        # PostgreSQL 17 on :5432, matching .env.example
npm install                 # also generates the Prisma client (generated/)
npm run db:migrate          # creates the tables
npm run dev                 # http://localhost:5002
```

The main API (`cd ../server && npm run dev`, port 5001) must be running as well.

Point the frontend at this service in the project root's `.env.local`:

```
NEXT_PUBLIC_COMMUNITY_API_URL=http://localhost:5002
```

If this variable is not set, the frontend sends community requests to `NEXT_PUBLIC_API_URL` (the main API's host). That suits a deployment where a reverse proxy routes those paths here.

## Deploy

1. Provide a PostgreSQL database and set `DATABASE_URL`. Set `MAIN_API_URL` to the main API's URL as this server can reach it, and the main API's `COMMUNITY_API_URL` to this service's URL as that server can reach it.
2. `npm ci && npm run db:migrate && npm start`.
3. Expose it in one of two ways:
   - Set `NEXT_PUBLIC_COMMUNITY_API_URL` to its public URL when building the frontend.
   - Or proxy `/api/community/` and `/uploads/community/` on the main API's host to this service.
4. Uploaded files are saved on this server's disk, in `uploads/community/`, and served at `/uploads/community/<file>`. Keep that folder on persistent storage and back it up along with the database.

## Changing the schema

Edit `prisma/schema.prisma`, then run `npm run db:migrate:dev -- --name <change>` against a development database. Commit the new folder in `prisma/migrations/`. Deploys apply it with `npm run db:migrate`.

Post categories are listed in `CATEGORIES` in `routes/community.js`. The same list is in the frontend's `lib/community.ts`, so change both.

## Layout

| Path | What it is |
|---|---|
| `server.js` | Express app: `/api/community` routes and `/uploads` files |
| `routes/community.js` | All endpoints |
| `middleware/auth.js` | Checks the Bearer token with the main API and records the user |
| `main-api.js` | Calls the main API |
| `db.js` | Prisma client (`@prisma/adapter-pg`) |
| `prisma/schema.prisma`, `prisma/migrations/` | Tables: `users`, `community_profiles`, `posts`, `post_reactions`, `comments`, `follows` |
| `prisma.config.js` | Prisma CLI settings (schema, migrations, `DATABASE_URL`) |
| `docker-compose.yml` | Local PostgreSQL |
