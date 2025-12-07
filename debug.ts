#!/usr/bin/env node

import { createInterface } from "readline";

async function main(): Promise<void> {
  const rl = createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  let count = 0;
  for await (const line of rl) {
    console.log(`Line ${++count}: "${line}"`);
    if (count >= 5) break;
  }
}

main().catch(console.error);