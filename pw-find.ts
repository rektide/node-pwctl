#!/usr/bin/env node

import { parsePwDevices } from "./list.ts";

async function main(): Promise<void> {
  const pattern = process.argv[2];

  if (!pattern) {
    console.error("Usage: pw-find <pattern>");
    process.exit(1);
  }

  const regex = new RegExp(pattern, "i");

  for await (const item of parsePwDevices()) {
    const description = item.attributes["node.description"] || "";

    if (regex.test(description)) {
      console.log(item.id);
    }
  }
}

main().catch(console.error);