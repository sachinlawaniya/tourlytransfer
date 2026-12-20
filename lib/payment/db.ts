import mysql, { type Connection } from "mysql2/promise";

// Port of includes/db.php: shared MariaDB/MySQL connection used by the booking and enquiry endpoints.
// Returns null when no database is configured or every host is unreachable.

const DB_HOST = process.env.DB_HOST ?? "";
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_NAME = process.env.DB_NAME ?? "";
const DB_USER = process.env.DB_USER ?? "";
const DB_PASS = process.env.DB_PASS ?? "";

export async function getDbConnection(requestHost = ""): Promise<Connection | null> {
  if (!DB_HOST || !DB_NAME || !DB_USER) return null;

  // On the live Hostinger server localhost connects with zero lag.
  const isLiveHostinger = requestHost.toLowerCase().includes("tourlytransfer.com");
  const hosts = isLiveHostinger ? ["localhost", "127.0.0.1", DB_HOST] : [DB_HOST, "localhost", "127.0.0.1"];

  for (const host of hosts) {
    try {
      return await mysql.createConnection({
        host,
        port: DB_PORT,
        database: DB_NAME,
        user: DB_USER,
        password: DB_PASS,
        charset: "utf8mb4",
        connectTimeout: 3000,
      });
    } catch (error) {
      console.error(`[TourlyTransfer DB] Connection warning for ${host}: ${(error as Error).message}`);
    }
  }
  return null;
}
