#!/usr/bin/env node
import "dotenv/config";
import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (process.env.DATABASE_URL) {
  console.log("DATABASE_URL is set; running prisma migrate deploy...");
  run("npx", ["prisma", "migrate", "deploy"]);
} else {
  console.log("DATABASE_URL is unset; skipping prisma migrate deploy.");
}

run("npx", ["next", "build"]);
