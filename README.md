<div align="center">

<img src="src/assets/Logo/GyanSetu-Logo.svg" alt="GyanSetu logo" width="72" />

# GyanSetu

**A full-stack course marketplace: instructors publish video courses, students pay with Razorpay and learn with tracked progress, admins moderate.**

React · Redux Toolkit · Express · MongoDB · Razorpay · Cloudinary · Brevo

[![Live demo](https://img.shields.io/badge/Live_demo-gyansetu--edu.vercel.app-0D9488?style=for-the-badge&logo=vercel&logoColor=white)](https://gyansetu-edu.vercel.app)

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-1.9-764ABC?logo=redux&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Razorpay](https://img.shields.io/badge/Payments-Razorpay-0C2451?logo=razorpay&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Media-Cloudinary-3448C5?logo=cloudinary&logoColor=white)

<img src="docs/screenshots/home.jpg" alt="GyanSetu home page" width="900" />

</div>

---

## Contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Key flows](#key-flows)
- [Data model](#data-model)
- [Key engineering decisions](#key-engineering-decisions)
- [Challenges and what I learned](#challenges-and-what-i-learned)
- [Screenshots](#screenshots)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API overview](#api-overview)
- [Security](#security)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [Acknowledgements](#acknowledgements)

## Overview

GyanSetu ("bridge of knowledge") is a production-deployed course marketplace built around three roles, each with its own dashboard and API permissions:

- **Students** browse the catalog, buy courses with Razorpay (or enroll instantly in free ones), watch lessons and track their progress.
- **Instructors** build courses section by section, upload videos to Cloudinary and follow their earnings on a dashboard.
- **Admins** see every user and course on the platform and can take a course down.

The React SPA is served from **Vercel** and calls a stateless **Express** REST API on **Render**, backed by **MongoDB Atlas**. Media lives on **Cloudinary**, payments run through **Razorpay**, and all transactional email (OTP, receipts, password reset) goes through the **Brevo** HTTP API.

## Features

### Students
- Email signup verified with a 6-digit OTP (expires after 5 minutes)
- Catalog by category, course detail pages with ratings and reviews
- Cart and checkout with **Razorpay**; **free courses enroll instantly** without a payment step
- Video player with a section/lesson sidebar and per-lesson progress tracking
- "Enrolled courses" page with a progress bar per course
- Rate and review a course after enrolling
- Profile, avatar upload, password change, account deletion
- Payment and enrollment confirmation emails

### Instructors
- Three-step course builder: course info → sections and lessons → publish (draft or published)
- Video and thumbnail uploads to Cloudinary, with file type and size checks
- Edit or delete only their own courses, sections and lessons
- Dashboard with students enrolled and revenue per course, plus charts (Chart.js)

### Admins
- Admin panel with all users and all courses in tabs
- Delete any course (removes it from enrolled students too)
- Create catalog categories

### Platform
- Role-based routing on the frontend and role middleware on the API
- Responsive UI with a working mobile menu, built with Tailwind CSS
- `Order` collection recording every enrollment (paid or free) for sales analytics

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18 (Create React App), React Router 6, Redux Toolkit, Tailwind CSS, React Hook Form, Chart.js, Swiper, video-react |
| Backend | Node.js, Express 4, Mongoose, JSON Web Tokens, bcrypt, express-fileupload |
| Database | MongoDB Atlas (replica set, used for multi-document transactions) |
| Payments | Razorpay Orders API + HMAC-SHA256 signature verification |
| Media | Cloudinary (images and course videos) |
| Email | Brevo transactional email API |
| Hosting | Vercel (frontend), Render (API) |

## Architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI["React SPA<br/>Redux Toolkit store<br/>React Router"]
    end

    subgraph Vercel["Vercel"]
        Static["Static build<br/>(CRA)"]
    end

    subgraph Render["Render"]
        API["Express API<br/>/api/v1"]
        MW["Middleware<br/>auth (JWT) · roles · rate limit<br/>file upload limits"]
        CTRL["Controllers<br/>Auth · Course · Section · SubSection<br/>Profile · Payments · Rating · Contact"]
    end

    DB[("MongoDB Atlas")]
    RZP["Razorpay"]
    CDN["Cloudinary"]
    MAIL["Brevo email API"]

    Static -->|serves| UI
    UI -->|"REST + Bearer JWT"| API
    UI -->|"Checkout widget"| RZP
    API --> MW --> CTRL
    CTRL -->|Mongoose| DB
    CTRL -->|"Create / fetch orders"| RZP
    CTRL -->|"Upload media"| CDN
    CTRL -->|"OTP, receipts, reset links"| MAIL
    UI -->|"Stream video / images"| CDN
```

**Project layout**

```
GyanSetu-edu/
├── src/                     # React frontend
│   ├── pages/               # Route-level pages (Home, Catalog, CourseDetails, ViewCourse, Dashboard …)
│   ├── components/core/     # Feature components (Auth, Dashboard, AddCourse, ViewCourse …)
│   ├── services/            # Axios connector, endpoint map, API operations
│   └── slices/              # Redux slices: auth, profile, cart, course, viewCourse
└── server/                  # Express backend
    ├── routes/              # auth, profile, course, payment, contact
    ├── controllers/         # Request handlers
    ├── models/              # Mongoose schemas
    ├── middleware/          # JWT auth, role guards, rate limiter
    ├── mail/templates/      # HTML email templates
    └── utils/               # Brevo mailer, Cloudinary uploader, validation
```

## Key flows

### Signup with email OTP

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant FE as React app
    participant API as Express API
    participant DB as MongoDB
    participant M as Brevo

    U->>FE: Fill signup form (Student / Instructor)
    FE->>API: POST /auth/sendotp { email }
    API->>DB: Email already registered?
    API->>DB: Save OTP (TTL 5 min)
    DB-->>API: pre-save hook
    API->>M: Send verification email
    M-->>U: 6-digit code
    API-->>FE: 200 "OTP sent" (code never returned)
    U->>FE: Enter code on /verify-email
    FE->>API: POST /auth/signup { details, otp }
    API->>API: Validate fields, role ∈ {Student, Instructor}
    API->>DB: Latest OTP for email matches?
    API->>DB: Create Profile + User (bcrypt hash)
    API-->>FE: 200 user (no password)
    FE->>API: POST /auth/login
    API-->>FE: JWT (24h) + httpOnly cookie
```

### Course purchase and payment

```mermaid
flowchart TD
    A["Student clicks Buy / Checkout"] --> B["POST /payment/capturePayment<br/>{ courses }"]
    B --> C{"Each course exists<br/>and not already enrolled?"}
    C -- No --> X["400 / already enrolled"]
    C -- Yes --> D{"Total price = 0?"}
    D -- "Yes (free)" --> E["Enroll directly<br/>(MongoDB transaction)"]
    D -- No --> F["Create Razorpay order<br/>notes: userId + course ids"]
    F --> G["Razorpay checkout in browser"]
    G --> H["POST /payment/verifyPayment<br/>order_id, payment_id, signature"]
    H --> I{"HMAC-SHA256 signature valid?<br/>(timing-safe compare)"}
    I -- No --> Y["Payment failed"]
    I -- Yes --> J{"Fetch order from Razorpay:<br/>same user, same courses,<br/>status paid, full amount?"}
    J -- No --> Y
    J -- Yes --> E
    E --> K["Push student into Course.studentsEnroled<br/>Push course into User.courses<br/>Create CourseProgress + Order"]
    K --> L["Enrollment email + payment receipt via Brevo"]
    L --> M["Course appears in Enrolled Courses"]
```

### Course creation (instructor)

```mermaid
flowchart TD
    S["Instructor opens Add Course"] --> A["Step 1: Course information<br/>title, description, price, category,<br/>tags, requirements, thumbnail"]
    A --> B["POST /course/createCourse"]
    B --> V{"Instructor role?<br/>Valid fields + image file?"}
    V -- No --> E1["400 / 401"]
    V -- Yes --> C["Upload thumbnail to Cloudinary<br/>Save Course as Draft<br/>Link to instructor + category"]
    C --> D["Step 2: Course builder"]
    D --> D1["Add / rename / delete sections<br/>/course/addSection …"]
    D1 --> D2["Add lessons with video<br/>/course/addSubSection"]
    D2 --> D3["Video uploaded to Cloudinary,<br/>duration stored"]
    D3 --> P["Step 3: Publish"]
    P --> Q{"Make public?"}
    Q -- Yes --> R["POST /course/editCourse<br/>status = Published"]
    Q -- No --> T["Stays a Draft"]
    R --> U["Visible in catalog;<br/>stats on instructor dashboard"]
```

Every section and lesson endpoint checks that the course belongs to the logged-in instructor before changing anything.

## Data model

```mermaid
erDiagram
    USER ||--|| PROFILE : has
    USER ||--o{ COURSE : "teaches / enrolls in"
    USER ||--o{ COURSE_PROGRESS : tracks
    CATEGORY ||--o{ COURSE : groups
    COURSE ||--o{ SECTION : contains
    SECTION ||--o{ SUBSECTION : contains
    COURSE ||--o{ RATING_AND_REVIEW : receives
    COURSE ||--o{ ORDER : "sold in"
    USER ||--o{ ORDER : places
    COURSE_PROGRESS }o--|| COURSE : for

    USER {
        string firstName
        string email
        string password "bcrypt hash"
        string accountType "Student | Instructor | Admin"
        string resetPasswordToken "one-time, 1h expiry"
    }
    COURSE {
        string courseName
        number price
        string thumbnail "Cloudinary URL"
        string status "Draft | Published"
    }
    SUBSECTION {
        string title
        string videoUrl "Cloudinary URL"
        string timeDuration
    }
    ORDER {
        ObjectId student
        ObjectId course
        ObjectId instructor
        number amount "0 for free courses"
        date createdAt
    }
    OTP {
        string email
        string otp
        date createdAt "TTL 5 min"
    }
```

## Key engineering decisions

**1. The server is the source of truth for payments.**
The client never tells the API what was bought or how much was paid. `capturePayment` computes the total from course prices in MongoDB and creates a Razorpay order whose `notes` carry the buyer's user id and course ids. `verifyPayment` then:
1. checks the Razorpay HMAC-SHA256 signature with `crypto.timingSafeEqual`, so the comparison doesn't leak timing;
2. fetches the order back from Razorpay and requires the same user, the same course set, `status: "paid"` and `amount_paid === amount`.

A valid signature alone isn't enough, because a signature for one order could otherwise be replayed against a different cart or another user's account.

**2. Enrollment is a single MongoDB transaction.**
Enrolling touches four collections: `Course.studentsEnroled`, `User.courses`, `CourseProgress` and `Order`. They are written inside `session.withTransaction`, with a conditional update (`studentsEnroled: { $ne: userId }`) so a retry or a double click cannot enroll twice. Emails are sent only after the commit. The trade-off is that the database must be a replica set (Atlas is), which is documented in setup.

**3. Free courses skip the payment provider entirely.**
When the server-computed total is ₹0, `capturePayment` enrolls directly through the same transactional path and returns `free: true`. No zero-value Razorpay orders, and one enrollment code path for both cases.

**4. Roles are read from the database on every request.**
The JWT only proves identity. The `isStudent` / `isInstructor` / `isAdmin` guards load the user and check `accountType`, so a role change or account removal takes effect immediately instead of waiting for a 24-hour token to expire. Cost: one indexed lookup per protected request, which is acceptable at this scale.

**5. Ownership is checked at the resource, not only at the role.**
Being an instructor is not enough to edit a course. Course, section and lesson handlers verify that the course belongs to `req.user.id`, and `editCourse` applies an allow-list of fields so a request can't rewrite `instructor`, `studentsEnroled` or ratings. Admins get a separate, explicit delete path.

**6. OTP signup with a short-lived, server-only code.**
OTPs live in a collection with a 5-minute TTL index, so MongoDB expires them without a cron job. A pre-save hook emails the code; the API response never contains it. Signup accepts only `Student` or `Instructor`, so no one can self-register as admin.

**7. Paid content is separated from the public course page.**
`getCourseDetails` (public) returns the syllabus and lesson titles only. Video URLs come from `getFullCourseDetails`, which requires an enrolled student or the owning instructor.

**8. Email over HTTPS instead of SMTP.**
SMTP delivery from the hosted API was unreliable (the history shows a port-465 attempt and a short-lived Resend switch). Sending through Brevo's HTTPS API removed the dependency on outbound SMTP ports and made failures visible as HTTP status codes.

**9. Simple, explicit rate limiting.**
A small in-memory fixed-window limiter protects login, signup, OTP, password reset, payments and contact. It needs no extra infrastructure; the known limit is that counters reset on restart and aren't shared across instances. A Redis store is on the roadmap.

## Challenges and what I learned

- **Trust boundaries.** The original code trusted the client in several places: the role sent at signup, the course list sent to payment verification, and the instructor on edit routes. Fixing these taught me to ask "who controls this value?" for every field a handler reads.
- **Data leaks through `populate`.** Course APIs populated the full instructor document, which exposed password hashes and reset tokens. I now select explicit public fields on every populate and strip `password` from auth responses.
- **Consistency across collections.** Enrollment used to be several independent writes, so a failure halfway left a student charged but not enrolled, or enrolled twice. Moving it into a transaction with an idempotent update solved both.
- **Payment integrity.** Signature checks prove that Razorpay signed something, not what the user should get. Binding the order to the user and the courses, then re-fetching it server-side, closed that gap.
- **Production-only bugs.** Several issues never appeared on localhost: SMTP blocked on the host, Cloudinary's dynamic-folder mode, CORS on the real domain, CRA only exposing `REACT_APP_` variables, and reset links pointing at the wrong domain until `FRONTEND_URL` was added.
- **Mobile is a real target.** The hamburger menu didn't work and thumbnails cropped badly on phones; fixing them made me test every page at phone width.

## Screenshots

| Home | Sign up (Student / Instructor) |
| --- | --- |
| <img src="docs/screenshots/home.jpg" alt="Home page" /> | <img src="docs/screenshots/signup.jpg" alt="Signup page" /> |
| **Log in** | **About** |
| <img src="docs/screenshots/login.jpg" alt="Login page" /> | <img src="docs/screenshots/about.jpg" alt="About page" /> |
| **Contact** | **Mobile** |
| <img src="docs/screenshots/contact.jpg" alt="Contact page" /> | <img src="docs/screenshots/home-mobile.jpg" alt="Home page on mobile" width="260" /> |

The diagrams above are also exported as images in [`docs/diagrams/`](docs/diagrams) for use outside GitHub.

## Getting started

### Prerequisites

- Node.js 16.18 or newer (see `.nvmrc`)
- A MongoDB **replica set**, such as a free MongoDB Atlas cluster (enrollment uses transactions)
- Free accounts on [Cloudinary](https://cloudinary.com), [Razorpay](https://razorpay.com) (test mode) and [Brevo](https://www.brevo.com)

### Install and run

```bash
git clone https://github.com/Bharat5399/GyanSetu-edu.git
cd GyanSetu-edu

# Frontend dependencies (repo root)
npm install

# Backend dependencies
npm install --prefix server

# Create env files (see the next section)
cp server/.env.example server/.env

# Start the API (port 4000) and the React app (port 3000) together
npm run dev
```

To run them separately, use `npm start` in the root and `npm run dev` inside `server/`.

## Environment variables

Never commit real values. Both `.env` files are already in `.gitignore`.

**Backend: `server/.env`** (template in [`server/.env.example`](server/.env.example))

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URL` | Yes | MongoDB connection string (Atlas / replica set) |
| `JWT_SECRET` | Yes | Long random string used to sign login tokens |
| `FRONTEND_URL` | Yes | Frontend origin used in password reset links, no trailing slash (e.g. `http://localhost:3000`) |
| `BREVO_API_KEY` | Yes | Brevo API key for transactional email |
| `BREVO_SENDER_EMAIL` | Yes | Verified sender address in Brevo |
| `CLOUD_NAME` | Yes | Cloudinary cloud name |
| `API_KEY` | Yes | Cloudinary API key |
| `API_SECRET` | Yes | Cloudinary API secret |
| `FOLDER_NAME` | Yes | Cloudinary folder for uploads (e.g. `gyansetu`) |
| `RAZORPAY_KEY` | Yes | Razorpay key id (use test keys locally) |
| `RAZORPAY_SECRET` | Yes | Razorpay key secret, used to verify payment signatures |
| `PORT` | No | API port, default `4000` |
| `TRUST_PROXY_HOPS` | No | Reverse proxies in front of Express, default `1` (use `0` when hit directly) |

**Frontend: `.env` in the repo root**

| Variable | Description |
| --- | --- |
| `REACT_APP_BASE_URL` | API base URL, e.g. `http://localhost:4000/api/v1` |
| `REACT_APP_RAZORPAY_KEY` | Razorpay key id (public) for the checkout widget |

## API overview

All routes are prefixed with `/api/v1`. 🔒 = needs a JWT (cookie or `Authorization: Bearer <token>`).

<details>
<summary><b>Auth</b> · <code>/auth</code></summary>

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/sendotp` | Public, 5 / 15 min | Email a signup OTP |
| POST | `/signup` | Public, 10 / 15 min | Create account with OTP |
| POST | `/login` | Public, 10 / 15 min | Log in, returns JWT |
| POST | `/changepassword` | 🔒 | Change password |
| POST | `/reset-password-token` | Public, 3 / hour | Email a reset link |
| POST | `/reset-password` | Public, 10 / 15 min | Set a new password with the link token |
</details>

<details>
<summary><b>Courses</b> · <code>/course</code></summary>

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/getAllCourses` | Public | Published courses |
| POST | `/getCourseDetails` | Public | Course page data (no video URLs) |
| POST | `/getFullCourseDetails` | 🔒 enrolled student / owner | Full content incl. videos and progress |
| POST | `/createCourse` | 🔒 Instructor | Create a course |
| POST | `/editCourse` | 🔒 Instructor (owner) | Edit allowed fields / publish |
| DELETE | `/deleteCourse` | 🔒 Instructor (owner) or Admin | Delete a course |
| GET | `/getInstructorCourses` | 🔒 Instructor | Own courses |
| POST | `/addSection` · `/updateSection` · `/deleteSection` | 🔒 Instructor (owner) | Manage sections |
| POST | `/addSubSection` · `/updateSubSection` · `/deleteSubSection` | 🔒 Instructor (owner) | Manage lessons |
| POST | `/updateCourseProgress` | 🔒 Student | Mark a lesson complete |
| GET | `/showAllCategories` | Public | Category list |
| POST | `/getCategoryPageDetails` | Public | Catalog page data |
| POST | `/createCategory` | 🔒 Admin | Add a category |
| POST | `/createRating` | 🔒 Student (enrolled) | Rate and review |
| GET | `/getAverageRating` · `/getReviews` | Public | Ratings |
</details>

<details>
<summary><b>Profile</b> · <code>/profile</code></summary>

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/getUserDetails` | 🔒 | Current user |
| PUT | `/updateProfile` | 🔒 | Update profile |
| PUT | `/updateDisplayPicture` | 🔒 | Upload avatar |
| DELETE | `/deleteProfile` | 🔒 | Delete account |
| GET | `/getEnrolledCourses` | 🔒 | Enrolled courses with progress |
| GET | `/instructorDashboard` | 🔒 Instructor | Students and revenue per course |
| GET | `/getAllUsers` | 🔒 Admin | All users for the admin panel |
</details>

<details>
<summary><b>Payments</b> · <code>/payment</code> and <b>Contact</b> · <code>/reach</code></summary>

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/payment/capturePayment` | 🔒 Student, 30 / 15 min | Create Razorpay order, or enroll free |
| POST | `/payment/verifyPayment` | 🔒 Student, 30 / 15 min | Verify signature + order, then enroll |
| POST | `/payment/sendPaymentSuccessEmail` | 🔒 Student | Email the receipt |
| POST | `/reach/contact` | Public, 5 / 10 min | Contact form |
</details>

## Security

- **Passwords** hashed with bcrypt; password hashes and reset tokens are never sent to the client (course APIs return only safe instructor fields).
- **JWT auth** (24h) from an httpOnly cookie or a Bearer header, with role guards: `isStudent`, `isInstructor`, `isAdmin`, `isInstructorOrAdmin`.
- **No self-registered admins**: signup only accepts `Student` or `Instructor`.
- **OTP privacy**: the code is only emailed, never returned by the API; OTPs expire after 5 minutes and are deleted once used.
- **No account enumeration on login**: a wrong email and a wrong password return the same error.
- **Cookies**: the JWT cookie is `httpOnly`, and `secure` in production.
- **One-time reset links**: reset tokens expire after an hour and are cleared once used; the link domain comes from `FRONTEND_URL`.
- **Ownership checks**: instructors can edit or delete only their own courses, sections and lessons, and `editCourse` accepts only an allow-list of fields.
- **Paid content protection**: full course content (video URLs) is served only to enrolled students and the course owner.
- **Only published courses can be bought**; drafts are rejected at checkout.
- **Payment integrity**: Razorpay signatures are checked with a timing-safe HMAC compare, and the order is fetched from Razorpay to confirm the user, the course list, `paid` status and the full amount before enrolling.
- **Atomic enrollment**: course, user, progress and order writes happen in one MongoDB transaction.
- **Rate limiting** on login, signup, OTP, password reset, payments and contact.
- **Input validation**: email/text/ObjectId checks, `express.json` body limit of 1 MB, upload limit of 100 MB with image/video type checks, and HTML-escaped contact form emails.
- **CORS** restricted to the production frontend and `localhost:3000`.
- **Error hygiene**: internal error messages are logged on the server, not sent to the client.
- **Clean deletes**: deleting a course or account removes the related sections, lessons, progress and category links.
- **Secrets** only in environment variables; `.env` files are git-ignored.

## Deployment

| Part | Host | Notes |
| --- | --- | --- |
| Frontend | Vercel | Build with `npm run build`; set `REACT_APP_BASE_URL` to the Render API URL and `REACT_APP_RAZORPAY_KEY` |
| Backend | Render | Root `server/`, start `npm start`; set every backend variable above, with `FRONTEND_URL=https://gyansetu-edu.vercel.app` |
| Database | MongoDB Atlas | Allow Render's outbound IPs in Network Access |

If you deploy the frontend to a new domain, add it to the CORS `origin` list in `server/index.js`.

## Roadmap

- Automated tests (Jest + Supertest for the API, React Testing Library for key screens)
- Instructor approval workflow for admins (the `approved` flag is stored but not yet enforced)
- Razorpay webhooks as a backup to client-side verification
- Shared rate-limit store (Redis) so limits work across multiple API instances
- Course search and filters in the catalog

## Acknowledgements

GyanSetu started from the **StudyNotion** MERN ed-tech project, built while following the StudyNotion tutorial series. The original structure (React + Redux frontend, Express + MongoDB backend, Razorpay and Cloudinary integration) comes from that project, and full credit for that foundation goes to its authors.

What I have added or changed since then:

- **Rebrand and redesign**: GyanSetu name, logo and a new teal/amber colour palette
- **Admin panel**: view all users and courses, delete courses, admin-only routes
- **Free course enrollment** that skips Razorpay when the total is ₹0
- **`Order` model** for sales and revenue tracking, a fixed "most selling" sort and shared dashboard UI components (stat cards, charts)
- **Email provider switch** from SMTP to the **Brevo** HTTP API so mail works on Render
- **Security hardening**: role checks on signup, ownership checks on course/section/lesson edits, payment order verification, private OTPs, one-time reset tokens, generic login errors, cascading deletes, no password hashes in API responses, enrolled-only course content, edit-field allow-list, atomic enrollment transactions, rate limiting, input validation, upload limits and escaped contact emails
- **Production fixes**: Cloudinary dynamic-folder uploads, CORS for the production domain, `FRONTEND_URL` for reset links, `REACT_APP_` env naming for Razorpay
- **Mobile fixes**: working hamburger menu, responsive thumbnails and review slider

---

<div align="center">

Built by [@Bharat5399](https://github.com/Bharat5399) · [Live demo](https://gyansetu-edu.vercel.app)

</div>
