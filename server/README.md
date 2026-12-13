# Backend

The backend is an Express API using MongoDB through Mongoose. Routes are
mounted under `/api/v1`:

- `/auth` for signup, login, OTP, and password reset
- `/profile` for account and profile operations
- `/course` for catalog, course editing, lessons, ratings, and progress
- `/payment` for Razorpay order capture and verification
- `/reach` for the contact form

## Run locally

From this directory, install dependencies and start the development server:

```powershell
npm install
npm run dev
```

Create `.env` using the values listed in [`.env.example`](.env.example).
Enrollment writes use a MongoDB transaction, so the database must support
transactions (MongoDB Atlas or a replica set). The API rate limiter uses
in-memory counters; use a shared store before running multiple backend
instances.
