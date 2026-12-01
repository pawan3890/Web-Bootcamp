# Personal Expense Tracker

A small web app where you record your income and expenses and see how much money you have left. I built it as my first Node.js project in the ICES Web Bootcamp.

## Features

- Create an account and log in. Passwords are hashed with bcrypt before they are saved.
- Add, edit and delete income and expense transactions.
- See your total income, total expense and balance in rupees.
- Every user sees only their own transactions.
- Works on a phone and on a laptop.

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
