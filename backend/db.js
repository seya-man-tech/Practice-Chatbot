import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

// A pool keeps a few connections open and reuses them
export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  allowPublicKeyRetrieval: true,
  connectionLimit: 10,
});
