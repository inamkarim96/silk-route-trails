# Deployment Guide (Vercel)

This project runs as **two Vercel projects** from the same repository:

| Project | Root directory | Purpose | Example URL |
| --- | --- | --- | --- |
| Client | `client` | Next.js website + admin dashboard | `https://silk-route-trails-pakistan.vercel.app` |
| API | `server` | Express + MongoDB backend | `https://silk-route-trails.vercel.app` |

> The API project returning `{"success":false,"message":"Internal server error."}` means the
> Express function could not connect to MongoDB. Configure the API environment variables below.

## 1. API project (root directory: `server`)

Set these in **Vercel → Project → Settings → Environment Variables** (Production + Preview):

| Variable | Required | Notes |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string, e.g. `mongodb+srv://user:pass@cluster.mongodb.net/silk_route_trails`. In Atlas allow access from `0.0.0.0/0` (or Vercel). |
| `JWT_SECRET` | Yes | Long random string. |
| `JWT_REFRESH_SECRET` | Yes | Long random string. |
| `CORS_ORIGIN` | Yes | `https://silk-route-trails-pakistan.vercel.app` |
| `ADMIN_EMAIL` | Yes | Administrator login email. |
| `ADMIN_PASSWORD_HASH` | Preferred | bcrypt hash: `node -e "console.log(require('bcryptjs').hashSync('YourPassword', 12))"` |
| `ADMIN_PASSWORD` | Fallback | Plaintext admin password if no hash is set. |
| `ADMIN_NAME` | Optional | Display name. |
| `NODE_ENV` | Recommended | `production` |

After saving, redeploy and verify:

```
GET https://silk-route-trails.vercel.app/api/health
→ { "success": true, "status": "ok", "database": "connected", ... }
```

If it still reports `"database": "disconnected"`, check the function logs for the MongoDB error
(wrong password, IP allow-list, or a localhost URI copied from `.env`).

## 2. Client project (root directory: `client`)

| Variable | Required | Value |
| --- | --- | --- |
| `API_PROXY_URL` | Yes | `https://silk-route-trails.vercel.app` (used by `/api` and `/uploads` rewrites). |
| `INTERNAL_API_URL` | Yes | `https://silk-route-trails.vercel.app/api` (used by Server Components). |
| `NEXT_PUBLIC_API_URL` | Optional | `/api` (browser calls the same-origin rewrite). |

The code now falls back to the production API URL when these are missing, but setting them
explicitly is recommended for future renames.

## 3. Verify admin login

1. Open `https://silk-route-trails-pakistan.vercel.app/login`.
2. Sign in with `ADMIN_EMAIL` + `ADMIN_PASSWORD` from the API project.
3. You should land on `/admin`. Any other valid account lands on `/customer`.

## 4. Cloudinary image uploads

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` on the API project.
Admin image uploads for destinations, tours, services, blog posts, gallery, homepage content, about
content, and branding are stored in Cloudinary. Uploads return a configuration error until all three
Cloudinary values are set.
