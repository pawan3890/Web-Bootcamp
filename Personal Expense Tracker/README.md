# Personal Expense Tracker

A small web app where you record your income and expenses and see how much money you have left. I built it as my first Node.js project in the ICES Web Bootcamp.

**Frontend:** HTML, CSS and plain JavaScript. **Backend:** Node.js and Express. **Database:** MongoDB Atlas with Mongoose. **Login:** bcrypt and JSON Web Tokens.

## Features

- Create an account and log in. Passwords are hashed with bcrypt before they are saved.
- Add, edit and delete income and expense transactions. A deleted transaction can be brought back with Undo for 6 seconds.
- See your total income, total expense and balance in rupees, for all time or for one month.
- Follow money in, money out and your balance on one chart, day by day across the month: the balance goes up when money comes in and down when you spend. Hover or use the arrow keys to see all three on any day, or open "Show the numbers" for a table.
- See where your money goes: a bar for each spending category, biggest first, with its amount and share (past six categories, the smallest are added up as "Other categories").
- Show only income or only expenses, pick one category, or search for words in the category or description.
- The month, filters and search stay in the page address, so a refresh or a bookmark keeps them.
- Every user sees only their own transactions. A login lasts one hour, then you log in again.
- Works on a phone and on a laptop.

## How it works

### The big picture

```mermaid
flowchart TB
    subgraph browser["Browser"]
        page["index.html + style.css<br/>forms, table, charts"]
        appjs["app.js<br/>fetch() and the login token"]
    end

    subgraph server["Node.js + Express: server.js"]
        static["express.static<br/>sends the files in public/"]
        authRoutes["routes/auth.js<br/>register, login, me"]
        guard["middleware/auth.js<br/>checks the login token"]
        txRoutes["routes/transactions.js<br/>list, add, update, delete"]
        models["models/<br/>User and Transaction (Mongoose)"]
    end

    subgraph atlas["MongoDB Atlas"]
        db[("expense_tracker<br/>users, transactions")]
    end

    page --> appjs
    appjs -- "GET /" --> static
    appjs -- "/api/auth (JSON)" --> authRoutes
    appjs -- "/api/transactions (JSON + token)" --> guard
    guard --> txRoutes
    authRoutes --> models
    txRoutes --> models
    models --> db
```

1. Express sends the browser the page, `app.js` and the styles from `public/`.
2. After that, `app.js` talks to the server only with `fetch()` and JSON, on addresses that start with `/api`.
3. Register and log in are open to everyone. Every transaction address goes through `middleware/auth.js` first.
4. The routes use the Mongoose models to read and write the `users` and `transactions` collections in MongoDB Atlas.
5. The server answers with JSON, and `app.js` draws the table, the summary and the charts from it.

### Register and log in

```mermaid
sequenceDiagram
    actor user as User
    participant app as Browser (app.js)
    participant auth as Server (routes/auth.js)
    participant db as MongoDB (users)

    user->>app: name, email and password
    app->>auth: POST /api/auth/register
    auth->>auth: check the data, then bcrypt.hash(password, 10)
    auth->>db: save name, email and passwordHash
    auth-->>app: 201 account created

    user->>app: email and password
    app->>auth: POST /api/auth/login
    auth->>db: find the user by email
    auth->>auth: bcrypt.compare(password, passwordHash)
    alt wrong email or password
        auth-->>app: 401 Wrong email or password
    else correct
        auth-->>app: 200 token (JWT, lasts 1 hour) and the user
        app->>app: keep the token in localStorage and show the dashboard
    end
```

The real password is never saved, only its hash. The answer for a wrong email and a wrong password is the same, so nobody can find out which emails have an account.

### Adding a transaction (every protected request works like this)

```mermaid
sequenceDiagram
    participant app as Browser (app.js)
    participant guard as middleware/auth.js
    participant tx as routes/transactions.js
    participant db as MongoDB (transactions)

    app->>guard: POST /api/transactions with Authorization: Bearer token
    alt no token, or the token has expired
        guard-->>app: 401, the app shows the login screen again
    else the token is valid
        guard->>tx: req.userId = the user id inside the token
        tx->>tx: checkTransaction(type, amount, category, date)
        alt the data is wrong
            tx-->>app: 400 with the reason
        else the data is fine
            tx->>db: Transaction.create with user = req.userId
            tx-->>app: 201 the saved transaction
            app->>app: load the list again, redraw the summary and charts
        end
    end
```

Listing, updating and deleting search with both the transaction id **and** `user: req.userId`. If someone asks for another user's transaction, nothing is found and the answer is 404.

### What happens when the page opens

```mermaid
flowchart TD
    open["Open localhost:3000<br/>in the browser"] --> saved{"Is a token saved<br/>in localStorage?"}
    saved -- no --> forms["Show the log in and<br/>create account forms"]
    saved -- yes --> me["GET /api/auth/me<br/>with the token"]
    me -- "401" --> forms
    forms -- "log in works" --> load
    me -- "200" --> load["GET /api/transactions"]
    load --> draw["Draw the summary, Money over time chart,<br/>spending bars and the table"]
    draw --> use["Add, edit or delete"]
    use -- "saved on the server" --> load
    draw --> filter["Pick a month, filter or search"]
    filter -- "no server call needed" --> draw
```

### How the data is saved

```mermaid
erDiagram
    USER ||--o{ TRANSACTION : "owns"
    USER {
        ObjectId _id PK
        String name
        String email "unique, saved in lowercase"
        String passwordHash "bcrypt hash, not the real password"
        Date createdAt
        Date updatedAt
    }
    TRANSACTION {
        ObjectId _id PK
        ObjectId user FK "the User who owns it"
        String type "income or expense"
        Number amount "at least 0.01"
        String category
        Date date
        String description "optional"
        Date createdAt
        Date updatedAt
    }
```

One user has many transactions. Each transaction keeps the `_id` of its owner in `user`, and that is what every query filters on.

## How the app keeps data safe

| Rule | How it is done |
| --- | --- |
| Never save a plain password | `bcrypt.hash` with cost 10 on register, `bcrypt.compare` on login |
| Stay logged in safely | A JWT signed with `JWT_SECRET`, valid for 1 hour, checked by `middleware/auth.js` |
| Users see only their own data | Every transaction query includes `user: req.userId` |
| Check incoming data | The routes check the required fields, and the Mongoose schemas check again before saving |
| Clear errors | Every error comes back as JSON `{ "message": "..." }` with the right status code |
| Keep secrets out of the code | The connection string and `JWT_SECRET` live in `.env`, which Git ignores |
| No code from user text | The page shows typed text with `textContent`, so it can never run as HTML |

## Built with

| Part | What I used |
| --- | --- |
| Frontend | HTML, CSS and plain JavaScript |
| Backend | Node.js and Express |
| Database | MongoDB Atlas with Mongoose |
| Login | bcryptjs for passwords, JSON Web Tokens for staying logged in |
| Testing | A Postman collection in `postman/` |

## Run it on your computer

1. Install [Node.js](https://nodejs.org) 20.11 or newer.
2. Install the packages:

   ```
   npm install
   ```

3. Copy `.env.example` to `.env` and fill in both values:
   - `MONGODB_CONNECTION_STRING`: from MongoDB Atlas, **Connect**, then **Drivers**. Put the database name `expense_tracker` before the `?`.
   - `JWT_SECRET`: any long random text. This makes one:

     ```
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```

4. Start the server:

   ```
   npm run dev
   ```

   `npm run dev` restarts by itself when you save a file. `npm start` runs it without that.
5. Open http://localhost:3000, create an account and log in.

### If something does not work

- **"IP isn't whitelisted"**: in Atlas, open **Network Access** and click **Add Current IP Address**. A new Wi-Fi network means a new IP, so you may need to do this again.
- **`querySrv ECONNREFUSED`**: Node could not look up the `mongodb+srv://` address on your network. In the Atlas **Connect** window, turn on **Legacy URI String** and use that `mongodb://` string instead.
- **"Failed to fetch"** on the page: the server is not running or is restarting. Wait until the terminal shows `Connected to MongoDB`, then try again.
- **`EADDRINUSE` (port 3000 is already in use)**: another copy of the server is still running. Stop it with **Ctrl + C** in its terminal.

## Project structure

```
server.js               starts Express, connects to MongoDB, handles errors
models/User.js          a user: name, email, passwordHash
models/Transaction.js   a transaction and the user who owns it
routes/auth.js          register, login, who am I
routes/transactions.js  list, add, update and delete transactions
middleware/auth.js      checks the login token on protected routes
public/index.html       the page: login forms and the dashboard
public/app.js           talks to the API and draws the page
public/*.css            the styles
postman/                Postman collection with tests for every endpoint
.env.example            the settings the app needs, without real values
```

## API

Send JSON with the header `Content-Type: application/json`. Routes marked **login** need the header `Authorization: Bearer <token>` from the login answer.

| Method | Endpoint | Login | Body | Answer |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | | `name`, `email`, `password` (8 to 72 characters) | 201 with the new user |
| POST | `/api/auth/login` | | `email`, `password` | 200 with `token` and `user` |
| GET | `/api/auth/me` | login | | 200 with the logged in user |
| GET | `/api/transactions` | login | | 200 with your transactions, newest first |
| POST | `/api/transactions` | login | `type` (`income` or `expense`), `amount`, `category`, `date`, `description` (optional) | 201 with the saved transaction |
| PUT | `/api/transactions/:id` | login | same as adding | 200 with the updated transaction |
| DELETE | `/api/transactions/:id` | login | | 204 |

Errors come back as `{ "message": "..." }`:

| Code | When |
| --- | --- |
| 400 | Missing or wrong data, or a bad id |
| 401 | Not logged in, wrong password, or the token has expired (after 1 hour) |
| 404 | The transaction does not exist or belongs to someone else |
| 409 | The email is already registered |

## Test the API with Postman

1. Start the server with `npm run dev`.
2. In Postman, click **Import** and choose `postman/expense-tracker.postman_collection.json`.
3. Open the collection's **...** menu, choose **Run collection**, then **Run**.

It runs 23 requests with 40 checks, including the error cases and a second user who must not see or change the first user's transactions. Each run adds two test users whose emails end in `@example.com`.
