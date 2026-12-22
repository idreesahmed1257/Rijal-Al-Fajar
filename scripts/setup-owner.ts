import "dotenv/config";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";
import mongoose from "mongoose";
import { initializeOwnerAccount, hasOwnerAccount } from "@/services/admin.service";
import { createAdminSchema } from "@/lib/validations/schemas";

async function main() {
  const exists = await hasOwnerAccount();
  if (exists) {
    console.error("An owner account already exists. Setup aborted.");
    process.exitCode = 1;
    return;
  }

  let name = process.env.OWNER_NAME?.trim() ?? "";
  let email = process.env.OWNER_EMAIL?.trim() ?? "";
  let password = process.env.OWNER_PASSWORD ?? "";

  if (!name || !email || !password) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!name) {
        name = (await rl.question("Owner full name: ")).trim();
      }
      if (!email) {
        email = (await rl.question("Owner email: ")).trim();
      }
      if (!password) {
        password = await rl.question("Owner password (min 8 chars): ");
      }
    } finally {
      rl.close();
    }
  }

  const parsed = createAdminSchema.parse({ name, email, password });
  const owner = await initializeOwnerAccount({
    ...parsed,
    skipSecretCheck: true,
  });

  console.log(`Owner account created for ${owner.name} (${owner.email}).`);
}

main()
  .catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "Failed to initialize owner.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => undefined);
  });
