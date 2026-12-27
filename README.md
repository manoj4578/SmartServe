# SmartServe - On-Demand Home Services Platform

SmartServe is a modern full-stack on-demand home services platform where customers can find and book vetted professionals such as plumbers, electricians, AC technicians, cleaners, maids, carpenters, and appliance repair specialists.

---

## 🏗️ Project Architecture & Structure

```
smartserve/
├── backend/
│   ├── database/
│   │   ├── schema.sql                 # Complete MySQL schema & pre-seeded categories
│   │   └── seedAdmin.js               # Standalone script to seed Admin superuser
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                  # MySQL connection pool & connection health check
│   │   │   └── environment.js         # Centralized environment variable loader
│   │   ├── controllers/
│   │   │   ├── auth.controller.js     # Customer/Provider registration & universal login
│   │   │   └── health.controller.js   # API & Database health check endpoint
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.js     # JWT Bearer token authentication
│   │   │   ├── error.middleware.js    # 404 & global exception error handlers
│   │   │   ├── role.middleware.js     # RBAC (Customer, Provider, Admin) & Approval checker
│   │   │   └── validate.middleware.js # Express-validator request body validation
│   │   ├── routes/
│   │   │   ├── auth.routes.js         # /api/v1/auth routes
│   │   │   ├── health.routes.js       # /api/v1/health routes
│   │   │   └── index.js               # Central API v1 router
│   │   ├── sockets/
│   │   │   └── index.js               # Socket.IO connection & room management
│   │   ├── utils/
│   │   │   ├── apiResponse.js         # Standardized JSON response helpers
│   │   │   └── token.js               # JWT sign & verify helpers
│   │   ├── app.js                     # Express application configuration
│   │   └── server.js                  # HTTP server bootstrap & Socket.IO listener
│   ├── .env                           # Local environment configuration (git ignored)
│   ├── .env.example                   # Template environment variables
│   ├── .gitignore
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   └── common/
│   │   │       ├── Footer.jsx         # Global footer
│   │   │       ├── Navbar.jsx         # Navigation bar with real-time socket status
│   │   │       └── ProtectedRoute.jsx # RBAC & approval route guard
│   │   ├── context/
│   │   │   ├── AuthContext.jsx        # Authentication state, login, registration
│   │   │   └── SocketContext.jsx      # Real-time Socket.IO client context
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx          # Role-aware dashboard (Customer/Provider/Admin)
│   │   │   ├── Home.jsx               # Landing page + live full-stack health tester
│   │   │   ├── Login.jsx              # Universal sign-in
│   │   │   └── Register.jsx           # Customer registration & Provider application
│   │   ├── services/
│   │   │   ├── api.js                 # Axios instance with JWT interceptor
│   │   │   ├── authService.js         # Auth API request wrappers
│   │   │   └── socket.js              # Socket.IO client connection manager
│   │   ├── App.jsx                    # Route hierarchy & layouts
│   │   ├── index.css                  # Modern responsive styling & design tokens
│   │   └── main.jsx                   # React 18 DOM root render
│   ├── .env                           # Local environment configuration (git ignored)
│   ├── .env.example                   # Template environment variables
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── package.json                       # Monorepo root helper scripts
└── README.md
```

---

## 📦 Required Dependencies

### Backend Dependencies (`backend/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `express` | ^4.21.2 | Fast, unopinionated web framework for Node.js |
| `mysql2` | ^3.11.5 | High-performance MySQL client with Promise & Connection Pool support |
| `dotenv` | ^16.4.7 | Zero-dependency module that loads environment variables from `.env` |
| `cors` | ^2.8.5 | Middleware to enable Cross-Origin Resource Sharing with the frontend |
| `helmet` | ^8.0.0 | Helps secure Express apps by setting various HTTP headers |
| `morgan` | ^1.10.0 | HTTP request logger middleware for node.js |
| `bcryptjs` | ^2.4.3 | Optimized bcrypt in plain JavaScript for secure password hashing |
| `jsonwebtoken` | ^9.0.2 | JSON Web Token implementation for stateless user authentication |
| `socket.io` | ^4.8.1 | Real-time, bidirectional, event-based communication |
| `express-validator` | ^7.2.0 | Middleware for input validation and sanitization |
| `nodemon` *(dev)* | ^3.1.9 | Automatically restarts node application when file changes are detected |

### Frontend Dependencies (`frontend/package.json`)
| Package | Version | Purpose |
|---|---|---|
| `react` | ^18.3.1 | Core UI library |
| `react-dom` | ^18.3.1 | React DOM renderer |
| `react-router-dom` | ^6.28.0 | Declarative routing for React web apps |
| `axios` | ^1.7.9 | Promise-based HTTP client for browser with interceptor support |
| `socket.io-client` | ^4.8.1 | Real-time client library matching backend Socket.IO |
| `lucide-react` | ^0.468.0 | Beautiful and consistent icons |
| `vite` *(dev)* | ^6.0.1 | Next-generation frontend build tool |
| `@vitejs/plugin-react` *(dev)*| ^4.3.4 | Fast Refresh with Babel in Vite |

---

## 🗄️ Database Connection Setup

### 1. MySQL Schema
The schema is defined in [`backend/database/schema.sql`](file:///c:/Users/Anoop%20Gangwar/OneDrive/Desktop/manoj/backend/database/schema.sql) and includes:
- `users`: Stores all accounts (Customer, Service Provider, Admin)
- `service_categories`: Pre-populated with 7 services (Plumber, Electrician, AC Technician, Cleaner, House Maid, Carpenter, Appliance Repair)
- `provider_profiles`: Links to `users` with `approval_status` (`pending`, `approved`, `rejected`)
- `bookings`: Scheduling, customer/provider assignment, amounts, statuses
- `reviews`: Customer reviews and 1-5 star ratings
- `notifications`: Real-time system notifications

### 2. Creating the Database
Run the following in your MySQL CLI or import `schema.sql` into MySQL Workbench / phpMyAdmin:
```bash
mysql -u root -p < backend/database/schema.sql
```

### 3. Connection Pooling (`backend/src/config/db.js`)
We use `mysql2/promise` connection pooling with keepalive:
- Handles concurrent queries efficiently without opening a new TCP connection per request.
- Auto-diagnoses common MySQL setup errors (e.g., `ECONNREFUSED`, `ER_BAD_DB_ERROR`, `ER_ACCESS_DENIED_ERROR`).

### 4. Admin Seeding (No Public Registration Rule)
In adherence to the platform rule **"Admin has login only; there must be no public Admin registration"**, run:
```bash
npm --prefix backend run seed:admin
```
This securely creates the initial Admin user with bcrypt password hashing.

---

## 🔌 Frontend-Backend Connection

1. **REST API**:
   - The frontend Axios instance (`frontend/src/services/api.js`) points to `http://localhost:5000/api/v1`.
   - **Request Interceptor**: Automatically attaches `Authorization: Bearer <token>` from `localStorage`.
   - **Response Interceptor**: Uniform error extraction and auto-logout on `401 Unauthorized`.
   - **CORS**: Backend (`backend/src/app.js`) is configured with `cors({ origin: env.clientUrl, credentials: true })`.

2. **Real-time Socket.IO**:
   - Backend initializes Socket.IO on the same HTTP server (`backend/src/server.js` and `backend/src/sockets/index.js`).
   - Frontend connects via `frontend/src/context/SocketContext.jsx`.
   - Socket handshake authenticates using the JWT token and joins user rooms (`user:<id>`, `role:<role>`).
   - The landing page includes a **Live Connection Monitor** with an interactive "Ping" button to verify the socket handshake instantly.

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)
```env
# Copy backend/.env.example -> backend/.env and fill in your local/cloud values.
# Never commit real credentials to GitHub!
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=smartserve_app
DB_PASSWORD=your_db_password
DB_NAME=smartserve_db
DB_CONNECTION_LIMIT=10

JWT_SECRET=replace_with_64_char_random_hex_secret
JWT_EXPIRES_IN=7d

INITIAL_ADMIN_NAME="SmartServe Administrator"
INITIAL_ADMIN_EMAIL=admin@example.com
INITIAL_ADMIN_PASSWORD=your_strong_admin_password
INITIAL_ADMIN_PHONE=9876543210
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000
```

---

## 🚀 How to Run the Project Locally

### Step 1: Install Dependencies
Dependencies for both backend and frontend can be installed from root:
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### Step 2: Set Up MySQL Database
1. Make sure your MySQL service is running.
2. Import the schema:
   ```bash
   mysql -u root -p < backend/database/schema.sql
   ```
3. Seed the initial Administrator account:
   ```bash
   cd backend
   npm run seed:admin
   ```

### Step 3: Start the Backend Server
```bash
cd backend
npm run dev
```
Backend will start on: **`http://localhost:5000`**

### Step 4: Start the Frontend Application
In a separate terminal:
```bash
cd frontend
npm run dev
```
Frontend will start on: **`http://localhost:5173`**

### Step 5: Verify the Application
1. Open **`http://localhost:5173`** in your browser.
2. The **Live Connection Monitor** on the home page will verify:
   - Backend API status (`/api/v1/health`)
   - MySQL database connection state
   - Real-time Socket.IO connection (click "Ping" to test live packet round-trip)
3. Test Customer registration under `Register -> Customer`.
4. Test Service Provider application under `Register -> Service Provider` (notice the Admin approval banner).
5. Sign in as Admin using the `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` configured in your local `backend/.env`.

