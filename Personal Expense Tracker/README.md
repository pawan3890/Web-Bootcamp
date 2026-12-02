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

### If MongoDB does not connect

- **"IP isn't whitelisted"**: in Atlas, open **Network Access** and click **Add Current IP Address**. A home IP can change, so you may need to do this again.
- **`querySrv ECONNREFUSED`**: Node could not look up the `mongodb+srv://` address on your network. In the Atlas **Connect** window, turn on **Legacy URI String** and use that `mongodb://` string instead.

## Project structure

```
server.js             starts Express, connects to MongoDB, handles errors
models/               User and Transaction schemas (Mongoose)
routes/auth.js        register, login, who am I
routes/transactions.js  list, add, update and delete transactions
middleware/auth.js    checks the login token on protected routes
public/               the frontend: index.html, app.js, styles
postman/              Postman collection with tests for every endpoint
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
