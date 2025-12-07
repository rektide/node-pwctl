#!/usr/bin/env node

import process from "node:process";
import { createInterface } from "node:readline";
import { spawn, ChildProcessWithoutNullStreams } from "child_process";

export interface Header {
  id: number;
  type: string;
}

export interface Attribute {
  key: string;
  value: string;
}

export interface Item {
  id: number;
  type: string;
  attributes: Attribute[];
}

export async function* readStdinLines(): AsyncGenerator<string> {
  const rl = createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    yield line;
  }
}

export async function* readLinesFromStream(stream: NodeJS.ReadableStream): AsyncGenerator<string> {
  const rl = createInterface({
    input: stream,
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    yield line;
  }
}

export async function* listCurrent(): AsyncGenerator<string> {
  const child = spawn("pw-cli", ["ls"], {
    stdio: ["ignore", "pipe", "inherit"],
  });

  yield* readLinesFromStream(child.stdout!);
}

export async function* listDetected(): AsyncGenerator<string> {
  if (process.stdin.isTTY) {
    yield* listCurrent();
  } else {
    yield* readStdinLines();
  }
}

export function parseHeaderLine(line: string): Header | null {
  const trimmed = line.trim();
  const match = trimmed.match(/^id\s+(\d+),\s+type\s+(.+)$/);
  if (!match) return null;

  return {
    id: parseInt(match[1]),
    type: match[2],
  };
}

export function parseAttributeLine(line: string): Attribute | null {
  const trimmed = line.trim();
  const match = trimmed.match(/^([\w.]+)\s*=\s*"([^"]*)"$/);
  if (!match) return null;

  return {
    key: match[1],
    value: match[2],
  };
}

export function isHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("id ");
}

export async function* parseItems(lines: AsyncGenerator<string> = listDetected()): AsyncGenerator<Item> {
  let currentItem: Item | null = null;

  for await (const line of lines) {
    if (isHeaderLine(line)) {
      if (currentItem) {
        yield currentItem;
      }

      const header = parseHeaderLine(line);
      if (header) {
        currentItem = {
          id: header.id,
          type: header.type,
          attributes: [],
        };
      }
    } else {
      const attr = parseAttributeLine(line);
      if (attr && currentItem) {
        currentItem.attributes.push(attr);
      }
    }
  }

  if (currentItem) {
    yield currentItem;
  }
}