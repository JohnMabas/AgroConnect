import { createInterface } from "node:readline/promises";
import "../src/config/env.js";
import { createInitialAdmin } from "../src/services/admin-bootstrap.service.js";
import { sequelize } from "../src/database/sequelize.js";

interface ScriptOptions {
  email: string | null;
  phone: string | null;
  name: string | null;
}

function parseArgs(argv: string[]): ScriptOptions {
  const values = new Map<string, string>();

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]!;
    if (!token.startsWith("--")) continue;

    const [rawKey, inline] = token.slice(2).split("=", 2);
    if (rawKey === "password") {
      throw new Error(
        "Do not pass the password on the command line. Use ADMIN_PASSWORD or interactive input.",
      );
    }
    if (rawKey === "allow-additional" || rawKey === "adopt-existing") {
      throw new Error(
        "Additional administrators and adoption of existing accounts are not allowed.",
      );
    }
    if (!rawKey) continue;

    const value = inline ?? argv[index + 1];
    if (inline === undefined && value !== undefined && !value.startsWith("--")) {
      index += 1;
    }
    values.set(rawKey, value ?? "");
  }

  return {
    email: values.get("email") ?? process.env.ADMIN_EMAIL ?? null,
    phone: values.get("phone") ?? process.env.ADMIN_PHONE ?? null,
    name: values.get("name") ?? process.env.ADMIN_NAME ?? null,
  };
}

async function promptVisible(prompt: string): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error(
      "No interactive terminal. Set ADMIN_EMAIL or pass --email.",
    );
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(prompt)).trim();
  } finally {
    rl.close();
  }
}

async function promptHidden(prompt: string): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error("No interactive terminal. Set ADMIN_PASSWORD.");
  }

  const stdin = process.stdin;
  const wasRaw = stdin.isRaw ?? false;
  stdin.setRawMode?.(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  process.stdout.write(prompt);

  return new Promise<string>((resolve, reject) => {
    let value = "";

    const finish = (): void => {
      stdin.off("data", onData);
      stdin.setRawMode?.(wasRaw);
      stdin.pause();
      process.stdout.write("\n");
    };

    const onData = (chunk: string): void => {
      const text = String(chunk);
      if (text === "\n" || text === "\r") {
        finish();
        resolve(value);
        return;
      }
      if (text === "\u0003") {
        finish();
        reject(new Error("Aborted."));
        return;
      }
      if (text === "\u007f" || text === "\b") {
        value = value.slice(0, -1);
        return;
      }
      value += text;
      process.stdout.write("*");
    };

    stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const email = options.email?.trim() || (await promptVisible("Admin email: "));
  const envPassword = process.env.ADMIN_PASSWORD;
  const password = envPassword
    ? envPassword
    : await promptHidden("Admin password: ");

  if (!envPassword) {
    const confirmation = await promptHidden("Confirm admin password: ");
    if (password !== confirmation) {
      throw new Error("Passwords do not match.");
    }
  }

  const admin = await createInitialAdmin({
    email,
    password,
    phone: options.phone,
    name: options.name,
  });

  console.log("Initial administrator created.");
  console.log(`  User ID: ${admin.id}`);
  console.log(`  Email:   ${admin.email}`);
  if (admin.phone_number) console.log(`  Phone:   ${admin.phone_number}`);
}

main()
  .catch((error: unknown) => {
    const message =
      error instanceof Error && error.message
        ? error.message
        : String(error ?? "Failed to create the initial administrator.");
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
