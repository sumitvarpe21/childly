import { PrismaClient } from "@prisma/client";
import { runChildlySeed } from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Childly database (verified vertical Shorts)...");
  await runChildlySeed(prisma, false);
  console.log("Childly seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
