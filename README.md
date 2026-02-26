# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.


//////Data Base Set up////////

A) Option 1
import the dump
CREATE DATABASE eco_venture CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

Select eco_venture > import > Chose file > eco_venture.sql > Go
Or through CLI: mysql -u root -p eco_venture < "eco_venture.sql"

B) Option 2
Create tables from scratch
-- DB
CREATE DATABASE IF NOT EXISTS eco_venture CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eco_venture;

-- users
CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  PRIMARY KEY (id),
  UNIQUE KEY uq_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- categories
CREATE TABLE categories (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cat_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- tours
CREATE TABLE tours (
  id INT NOT NULL AUTO_INCREMENT,
  category_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  location VARCHAR(120) DEFAULT NULL,
  description VARCHAR(600) DEFAULT NULL,
  price DECIMAL(10,2) NOT NULL,
  available_slots INT NOT NULL DEFAULT 0,
  start_date DATE DEFAULT NULL,
  end_date DATE DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_tours_category (category_id),
  CONSTRAINT fk_tours_category FOREIGN KEY (category_id)
    REFERENCES categories(id) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- tour_images
CREATE TABLE tour_images (
  id INT NOT NULL AUTO_INCREMENT,
  tour_id INT NOT NULL,
  url VARCHAR(512) NOT NULL,
  alt VARCHAR(200) DEFAULT NULL,
  sort_order INT DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_ti_tour (tour_id),
  CONSTRAINT fk_ti_tour FOREIGN KEY (tour_id)
    REFERENCES tours(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- payment_methods
CREATE TABLE payment_methods (
  id INT NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  brand VARCHAR(20) NOT NULL,
  last4 CHAR(4) NOT NULL,
  exp_month TINYINT NOT NULL,
  exp_year SMALLINT NOT NULL,
  name_on_card VARCHAR(120) DEFAULT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  fingerprint CHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pm_user_fingerprint (user_id, fingerprint),
  KEY idx_pm_user (user_id),
  CONSTRAINT fk_pm_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- bookings
CREATE TABLE bookings (
  id INT NOT NULL AUTO_INCREMENT,
  tour_id INT NOT NULL,
  user_id BIGINT UNSIGNED DEFAULT NULL,
  customer_name VARCHAR(120) NOT NULL,
  location VARCHAR(120) DEFAULT NULL,
  contact_email VARCHAR(160) DEFAULT NULL,
  seats INT NOT NULL,
  booking_date DATE NOT NULL,
  payment_type ENUM('pay_on_site','card') NOT NULL DEFAULT 'pay_on_site',
  payment_method_id INT DEFAULT NULL,
  total_price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  status ENUM('confirmed','cancelled') NOT NULL DEFAULT 'confirmed',
  booked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_bk_tour (tour_id),
  KEY idx_bk_user (user_id),
  KEY idx_bk_date (booking_date),
  CONSTRAINT fk_bk_tour FOREIGN KEY (tour_id)
    REFERENCES tours(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_bk_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_bk_pm FOREIGN KEY (payment_method_id)
    REFERENCES payment_methods(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- minimal seed so tourId=1 exists
INSERT INTO categories(name) VALUES ('Hiking') ON DUPLICATE KEY UPDATE name=VALUES(name);
INSERT INTO tours(category_id,name,location,description,price,available_slots,start_date,end_date,image_url)
VALUES (1,'Forest Trail','Peak District','Intro hike',50.00,20,'2025-01-01','2025-12-31',NULL)
ON DUPLICATE KEY UPDATE name=VALUES(name);



//////Run back end ///////

1)

create server/.env
API_PORT=4000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=eco_venture
DB_USER=eco_user
DB_PASS=eco_pass

in terminal cd ./eco-venture
paste:
# JWT secret (hex)
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# Session secret (base64)
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"


JWT_SECRET=<paste JWT secret>
SESSION_SECRET=<paste session secret>
FRONTEND_ORIGIN=http://localhost:5173
VITE_API_URL=http://localhost:4000/api
JWT_EXPIRES=7d
ENV=dev

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true   
SMTP_USER=<email>
SMTP_PASS=<app password>
FROM_EMAIL="EcoVenture Receipts <email>"

2)
Install and start
npm install

--terminal 1 to start server
npm run server

--terminal 2 to start front end 
npm run dev  



//// Test the API and GUI ////

API
(Postman)

create an Environment 
baseUrl = http://localhost:4000/api
token = (leave blank the login will set it)

1) register customer
POST {{baseUrl}}/auth/register
Body (JSON):
{"username":"cust1","password":"Passw0rd!","email":"cust1@example.com","role":"customer"}

Test:
pm.test("created/ok", () => [200,201].includes(pm.response.code));

2) Login + Save token
POST {{baseUrl}}/auth/login
Body (JSON): {"username":"cust1","password":"Passw0rd!"}

Test:
const data = pm.response.json();
pm.test("has token", () => !!data.token);
pm.environment.set("token", data.token);

3) Create booking (Auth)
POST {{baseUrl}}/bookings
Header: Authorization: Bearer {{token}}
Body (JSON)  ← camelCase keys:
{
  "tourId": 1,
  "seats": 2,
  "bookingDate": "2025-11-14",
  "contactEmail": "demo@example.com",
  "paymentType": "pay_on_site"
}

Test:
pm.test("created/ok", () => [200,201].includes(pm.response.code));
const b = pm.response.json();
pm.test("has id", () => !!b.id);



4) My Bookings (auth)

GET {{baseUrl}}/me/bookings
Header: Authorization: Bearer {{token}}

Test:
pm.test("200 OK", () => pm.response.code === 200);
const body = pm.response.json();
pm.test("has pagination", () => typeof body.page === "number" && typeof body.total === "number");
pm.test("items array", () => Array.isArray(body.items));

5) Cancel Booking (Auth)
DELETE {{baseUrl}}/bookings/:id
Header: Authorization: Bearer {{token}}


///GUI

1-Open http://localhost:5173

2-Browse Categories > Tour

3-Register / Login

4-Create a Booking- verify it appears under My bookings



