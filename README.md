# CodeAlpha_Event_Registration

**CodeAlpha Backend Development Internship — Task 2: Event Registration System**

A full-stack Event Registration System built with **Node.js**, **Express.js**, **MongoDB (Mongoose)**, and **JWT authentication**, paired with a clean HTML/CSS/JavaScript frontend.

## Features

- Browse, search, and filter events by category
- View event details and live seat availability
- User registration and login with **bcrypt** password hashing and **JWT** authentication
- Link registrations to both `User` and `Event` documents in MongoDB
- Atomic seat reservation (`registeredCount < capacity`) to prevent overbooking
- Duplicate registration prevention via compound unique index (`{ user, event }`)
- View and cancel personal registrations (with atomic seat release)
- **Organizer (Admin) Panel** to create, delete events, and view event attendee lists

## Project Structure

```
CodeAlpha_Event_Registration/
├── config/
│   └── db.js                 # MongoDB connection helper
├── middleware/
│   └── auth.js               # JWT verification & role authorization
├── models/
│   ├── User.js               # User schema with password hashing
│   ├── Event.js              # Event schema with virtual seatsAvailable
│   └── Registration.js       # User <-> Event join collection
├── routes/
│   ├── authRoutes.js         # Register, Login, Me endpoints
│   ├── eventRoutes.js        # Event CRUD & attendee list endpoints
│   └── registrationRoutes.js # Register, My Registrations, Cancel endpoints
├── public/
│   ├── index.html            # Frontend UI
│   ├── style.css             # Styling
│   └── script.js             # Frontend API integration
├── seed.js                   # Sample users & events seeder
├── server.js                 # Express entry point & error handler
├── .env.example              # Environment variable template
└── package.json
```

## Setup Instructions

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` (copy from `.env.example` if needed):
   ```env
   PORT=5001
   MONGO_URI=mongodb://127.0.0.1:27017/event_registration
   JWT_SECRET=your_super_secret_key_here
   JWT_EXPIRES_IN=7d
   ```
3. Make sure MongoDB is running locally, then seed sample data:
   ```bash
   npm run seed
   ```
4. Start the server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5001` in your browser.

## Demo Accounts (after running `npm run seed`)

- **Organizer (Admin):** `admin@codealpha.tech` / `Password123!`
- **Attendee (User):** `student@codealpha.tech` / `Password123!`

## API Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Create attendee account |
| POST | `/api/auth/login` | Public | Login & receive JWT |
| GET | `/api/auth/me` | Auth | Current user profile |
| GET | `/api/events` | Public | List/search/filter events |
| GET | `/api/events/:id` | Public | Event details |
| POST | `/api/events` | Admin | Create new event |
| PUT | `/api/events/:id` | Admin | Update event |
| DELETE | `/api/events/:id` | Admin | Delete event & registrations |
| GET | `/api/events/:id/registrations` | Admin | View event attendees |
| POST | `/api/registrations` | Auth | Register for an event |
| GET | `/api/registrations/my` | Auth | View own registrations |
| GET | `/api/registrations/:id` | Owner/Admin | View single registration |
| PATCH | `/api/registrations/:id/cancel` | Owner/Admin | Cancel registration |
