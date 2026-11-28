# Farm2Home – AI-Powered Farmer-to-Consumer Digital Marketplace

Farm2Home is a full-stack marketplace that connects local growers directly with consumers. Farmers can list harvests, manage stock and delivery slots, and track orders; shoppers can discover nearby produce, compare prices, place orders, and review their purchases. The platform also includes location-aware delivery estimates, inventory controls, and AI-assisted price and demand insights. It demonstrates how software can make farm-to-home buying more transparent while giving small growers a direct route to customers.

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18.3+-61DAFB.svg?logo=react&logoColor=black)](https://react.dev)
[![MySQL 8](https://img.shields.io/badge/MySQL-8.0-4479A1.svg?logo=mysql&logoColor=white)](https://www.mysql.com)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4+-38B2AC.svg?logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.4+-F7931E.svg?logo=scikitlearn&logoColor=white)](https://scikit-learn.org)
[![OpenCV](https://img.shields.io/badge/OpenCV-4.9+-5C3EE8.svg?logo=opencv&logoColor=white)](https://opencv.org)

Farm2Home connects local growers with consumers through direct produce listings, online ordering, and delivery coordination.

---

## 1. Key Platform Capabilities

1. **Direct Farmer-to-Consumer Commerce**:
   - Farmers list harvested agricultural produce and determine their own selling prices.
   - Consumers purchase directly with full itemized cost transparency (produce cost + distance delivery charge + ₹10 service fee).
2. **Hyper-Local Discovery & GPS Distance Engine**:
   - OpenStreetMap & Leaflet interactive map showing verified farmer locations.
   - Haversine distance algorithm calculating actual mileage from farm to kitchen and enforcing farmer delivery radii.
3. **Scheduled Delivery & Capacity Management**:
   - Time slot selection (Morning 8 AM - 11 AM, Afternoon 1 PM - 4 PM, Evening 5 PM - 8 PM).
   - Validated against seller's operating schedule and daily order capacity.
4. **Atomic Inventory & Concurrency Protection**:
   - Database transactions with pessimistic row locking (`SELECT ... FOR UPDATE`) preventing duplicate stock deductions or overselling.
   - Immutable double-entry inventory ledger (`inventory_transactions`) recording additions, reservations, and cancellations.
5. **Razorpay & Verified Mock Payment Adapter**:
   - Test mode payment integration with secure server-side HMAC signature verification.
   - Order status transitions strictly verified on backend.
6. **Verified Purchase Customer Reviews**:
   - 1-to-5 star ratings across Freshness, Quality, Packaging, Communication, and Overall Experience.
   - Restricted strictly to verified buyers for delivered orders with anti-duplicate enforcement.
7. **6 Integrated AI/ML Intelligence Modules**:
   - **Module 1: Agricultural Market Price Intelligence**: Benchmark comparisons against AGMARKNET mandi rates and 14-day linear regression trend forecasting.
   - **Module 2: Consumer Demand Forecasting**: Ridge regression predicting upcoming 7-day demand with day-of-week seasonality factors.
   - **Module 3: Computer Vision Quality Grading**: OpenCV color saturation, surface defect detection, and freshness indexing.
   - **Module 4: Geo-Aware Personalized Recommendations**: Location, distance, rating, and stock availability matching.
   - **Module 5: Spoilage & Unsold Inventory Risk**: Post-harvest decay curve estimating unsold stock at expiration with promotional advisories.
   - **Module 6: Farm2Home AI Assistant**: Bilingual, context-aware interactive chatbot utilizing authenticated database context.

---

## 2. Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts, Leaflet, React Leaflet.
- **Backend**: Python 3.13, FastAPI, Pydantic v2, SQLAlchemy ORM, Alembic, PyMySQL, Argon2 password hashing (`argon2-cffi`), PyJWT.
- **Database**: MySQL 8 (with PyMySQL connector) + automatic zero-config SQLite development fallback.
- **AI/ML Engine**: Scikit-Learn, Pandas, NumPy, OpenCV (`opencv-python-headless`).
- **Payments**: Razorpay SDK (Test Mode) + verified mock adapter.

---

## 3. Database Schema & Architecture (18 Tables)

The database schema is fully normalized and follows strict foreign key integrity:

| Table | Purpose |
| :--- | :--- |
| `users` | Central authentication table with Argon2 hashes and roles (`ADMIN`, `SELLER`, `CONSUMER`). |
| `seller_profiles` | Farm details, GPS coordinates, KYC status (`PENDING/APPROVED/SUSPENDED`), delivery radius. |
| `consumer_addresses` | Geocoded consumer delivery destinations with landmark and PIN codes. |
| `categories` | Agricultural classifications (Vegetables, Fruits, Grains, Pulses, Oilseeds, Spices, Dairy). |
| `products` | Produce catalog with unit price, stock quantity, harvest date, quality grade. |
| `product_images` | Produce photographs with primary flags. |
| `inventory_transactions` | Audit ledger tracking stock additions, reservations, deductions, and cancellation restores. |
| `delivery_slots` | Farmer operating windows with capacity limits. |
| `orders` | Master order records with statuses (`ORDER_PLACED` → `DELIVERED`). |
| `order_items` | Historic immutable snapshot of item prices and quantities at purchase time. |
| `payments` | Transaction records supporting Razorpay test mode and verified signatures. |
| `deliveries` | Tracking milestones, estimated delivery time, and transit distance. |
| `reviews` | Verified-purchase ratings across freshness, quality, packaging, and communication. |
| `notifications` | In-app alerts for order lifecycle updates and stock warnings. |
| `complaints` | Dispute management tickets handled by administrators. |
| `refunds` | Audit trail of processed order refunds. |
| `ai_predictions` | Persisted model outputs (price trends, demand, vision defect scores). |
| `product_price_history` | Historical price revisions made by farmers. |

> A ready-to-run SQL schema file for MySQL Workbench is located at: `backend/schema.sql`.

---

## 4. Demo Accounts

The database seeds sample farms, products, and accounts for local preview. Set ADMIN_DEFAULT_PASSWORD, DEMO_SELLER_PASSWORD, and DEMO_CONSUMER_PASSWORD in your private backend/.env file. Do not publish that file. ## 5.
$2 Local Setup & Execution Guide

### Prerequisites
- Python 3.10+ (Python 3.13 tested)
- Node.js 18+ & npm 9+
- (Optional) MySQL 8 Server or Docker

### 1. Backend Setup
```bash
# Navigate to backend directory
cd backend

# Create Python virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
.\venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Run database migration & baseline seeding
python -m app.database.seed

# Start FastAPI server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
FastAPI Swagger documentation will be available at: **http://127.0.0.1:8000/docs**

### 2. Frontend Setup
```bash
# In a separate terminal, navigate to frontend directory
cd frontend

# Install npm dependencies
npm install

# Start Vite development server
npm run dev
```
The Farm2Home web application will open at: **http://localhost:5173**

---

## 6. Docker Turnkey Deployment

To run MySQL 8, FastAPI, and React in isolated Docker containers:
```bash
docker-compose up --build
```
- Web Application: `http://localhost:5173`
- API Documentation: `http://localhost:8000/docs`
- MySQL 8: `localhost:3306`

---

## 7. Public Deployment (Netlify + Railway API)

Netlify hosts the Vite frontend. The FastAPI backend runs as a Docker service on Railway because Netlify's server runtime is Node.js based. Full setup instructions are in [NETLIFY_DEPLOYMENT.md](NETLIFY_DEPLOYMENT.md).

### Upload the project to GitHub

1. Create or use a public GitHub repository for this project.
2. In PowerShell, from this project folder, commit and push your changes:

   git add -A
   git commit -m "Switch deployment setup to Netlify"
   git push -u origin main

The repository's Git remote is already configured. Do not add backend/.env, database files, or uploaded files to GitHub.

### Deploy the API on Railway

1. Create a Railway service from the GitHub repository and set its root directory to `backend` so it uses the existing Dockerfile.
2. Add a PostgreSQL service and connect its `DATABASE_URL` to the API service.
3. Add the API secrets listed in `NETLIFY_DEPLOYMENT.md`, deploy, and copy the public API URL.

### Deploy the frontend on Netlify

1. Import the same GitHub repository into Netlify. The root `netlify.toml` builds the `frontend` directory and publishes `frontend/dist`.
2. Set `VITE_API_BASE_URL` to the API URL followed by `/api/v1`.
3. Deploy. Netlify shows the live site URL when the build completes.

## 8. Running Backend Tests

The project includes unit and integration tests covering authentication, database transactions, role separation, location calculations, and AI modules:
```bash
cd backend
.\venv\Scripts\pytest -v
```
Run the test suite locally before release.
