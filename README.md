# GyanSetu Edtech Project

GyanSetu is a React learning platform backed by an Express API and MongoDB. The
backend also uses Razorpay for payments, Cloudinary for course media, and Brevo
for transactional email.

## Requirements

- Node.js `16.18.0` (the version in `.nvmrc`)
- MongoDB Atlas or another MongoDB replica set (enrollment uses transactions)
- Brevo, Cloudinary, and Razorpay accounts for the related features

## Local setup

1. Install the frontend dependencies from the repository root:

   ```powershell
   npm install
   ```

2. Install the backend dependencies:

   ```powershell
   npm install --prefix server
   ```

3. Create `server/.env` from `server/.env.example` and fill in its values. Keep
   real credentials out of Git.

4. Create a root `.env` for the frontend:

   ```dotenv
   REACT_APP_BASE_URL=http://localhost:4000/api/v1
   REACT_APP_RAZORPAY_KEY=your_razorpay_key_id
   ```

5. Start both apps from the root:

   ```powershell
   npm run dev
   ```

The frontend runs on `http://localhost:3000` and the API defaults to
`http://localhost:4000`. To run them separately, use `npm start` from the root
and `npm run dev` from `server`.

## Configuration notes

- The backend requires `JWT_SECRET`, `MONGODB_URL`, `BREVO_API_KEY`,
  `BREVO_SENDER_EMAIL`, `CLOUD_NAME`, `API_KEY`, `API_SECRET`, `FOLDER_NAME`,
  `RAZORPAY_KEY`, and `RAZORPAY_SECRET`. `PORT` and `TRUST_PROXY_HOPS` are
  optional; defaults are `4000` and `1`.
- Set `TRUST_PROXY_HOPS` to the number of trusted reverse proxies before
  Express. Use `0` when the API is reached directly.
- API rate limits are stored in process memory. They reset when the server
  restarts and are not shared across multiple backend instances.
- Use Razorpay test credentials while developing.

See [server/README.md](server/README.md) for backend-specific details.

## Credits

GyanSetu started from the open-source StudyNotion MERN tutorial project. On top
of that base I added the admin panel, free course enrollment, order tracking for
sales, the Brevo email setup, mobile layout fixes, and a round of security fixes
(payment verification, course ownership checks, rate limiting and input
validation).
