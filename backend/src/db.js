import "dotenv/config";
import { PrismaClient } from "./generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30000,
  // Neon may need several seconds to wake a compute after inactivity.
  connectionTimeoutMillis: 15000,
});

export const prisma = new PrismaClient({ adapter });
