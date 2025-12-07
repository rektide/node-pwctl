#!/usr/bin/env node

import { listDetected, parseItems, Item, Attribute } from "./list.js";

async function main(): Promise<void> {
  const pattern = process.argv[2];

  if (!pattern) {
    console.error("Usage: pw-find <pattern>");
    process.exit(1);
  }

  const regex = new RegExp(pattern, "i");
  const items: Item[] = [];

  for await (const item of parseItems()) {
    const description = item.attributes.find((attr: Attribute) =>
      attr.key === "node.description"
    )?.value ||
      "";

    if (regex.test(description)) {
      console.log(item.id);
    }
  }
}

main().catch(console.error);