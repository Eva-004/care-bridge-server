# CareBridge – Backend API

The backend of **CareBridge**, a two-way donation platform where users can request financial assistance and donors can support verified requests. It manages help requests, donations, campaigns, user roles, and administrative operations.

🌐 **Live Website:** [CareBridge](https://care-bridge-zeta.vercel.app/)

## 🛠️ Technologies Used

- Node.js
- Express.js
- TypeScript
- MongoDB
- Better Auth
- Multer
- GridFS
- Axios
- Stripe / SSLCommerz (if configured)

## ✨ Core Features

- User authentication with Better Auth.
- Role and permission management.
- Help request submission and verification.
- Document uploads using Multer and MongoDB GridFS.
- Donation and payment management.
- Donation history tracking.
- Campaign management.
- Email notifications.
- Admin operations and dashboard data.

## 📡 API Documentation

Base URL:

```text
http://localhost:5000
```

### Authentication

Authentication is handled by **Better Auth**, which manages user authentication and sessions.

### User Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/user` | Get all users |
| PATCH | `/user/:id` | Update user role |
| PATCH | `/user/:id/role` | Update user role |
| DELETE | `/user/:id` | Delete a user |

### Role Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/roles` | Get all roles |
| GET | `/roles/:slug` | Get an active role by slug |
| POST | `/roles` | Create a new role |
| PATCH | `/roles/:id` | Update a role |
| DELETE | `/roles/:id` | Delete a role |

### Help Categories

| Method | Endpoint | Description |
|---|---|---|
| GET | `/helpCategories` | Get all help categories |
| POST | `/helpCategories` | Create a help category |

### Help Requests

| Method | Endpoint | Description |
|---|---|---|
| GET | `/helpRequests` | Get help requests |
| GET | `/helpRequests/:id` | Get a single request |
| GET | `/helpRequests/user/:userId` | Get requests by user |
| POST | `/helpRequests` | Submit a help request |
| PATCH | `/helpRequests/:id` | Update a help request |
| DELETE | `/helpRequests/:id` | Delete a help request |

**Query Parameters:**

- `search` – Search requests by name or description.
- `category` – Filter requests by category.
- `urgency` – Filter requests by urgency.

**Document Upload:** The help request endpoint supports multipart/form-data with the `documents` field. Files are stored using MongoDB GridFS.

### File Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/files/:id` | Retrieve uploaded documents |

### Donations & Payments

| Method | Endpoint | Description |
|---|---|---|
| GET | `/donations/:email` | Get donations by donor email |
| GET | `/payments/:email` | Get payment records by donor email |
| GET | `/donationHistory` | Get all donation history |
| GET | `/myDonationHistory/:userId` | Get donation history by user |

### Campaigns & Additional Routes

The backend also includes dedicated route modules for:

- Campaign management (`campaign.ts`)
- Donation operations (`donationRoutes.ts`)
- Help request payments (`helpRequestPaymentRoutes.ts`)
- Image uploads (`uploadImage.ts`)

## ⚙️ Local Setup

### Prerequisites

- Node.js (LTS)
- npm
- MongoDB Atlas or local MongoDB
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Eva-004/care-bridge-server
```

### 2. Navigate to the Project

```bash
cd carebridge-server-side
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
```

Add other required credentials for payment services, email, and image hosting according to your configuration.

### 5. Run the Development Server

```bash
npm run dev
```

The backend will run at:

```text
http://localhost:5000
```

## 📂 Project Structure

```text
carebridge-server-side/
├── campaign.ts
├── campaignEmails.ts
├── donationHistoryRoutes.ts
├── donationRoutes.ts
├── helpRequestPaymentRoutes.ts
├── helpRequestPaymentService.ts
├── sendEmails.ts
├── uploadImage.ts
├── index.ts
├── package.json
├── tsconfig.json
└── .env
```

## 🌐 Related Project

**Live Application:** [CareBridge](https://care-bridge-zeta.vercel.app/)

---

**CareBridge – Connecting People Who Need Help With People Who Care.**