#!/usr/bin/env node

import * as process from "node:process";
import { createInterface } from "node:readline";
import { spawn } from "child_process";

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

export function readStdinLines(): AsyncIterable<string> {
  return createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });
}

export function readLinesFromStream(
  stream: NodeJS.ReadableStream,
): AsyncIterable<string> {
  return createInterface({
    input: stream,
    crlfDelay: Infinity,
  });
}

export function listCurrent(): AsyncIterable<string> {
  const child = spawn("pw-cli", ["ls"], {
    stdio: ["ignore", "pipe", "inherit"],
  });

  return readLinesFromStream(child.stdout!);
}

export function listDetected(): AsyncIterable<string> {
  if (process.stdin.isTTY) {
    return listCurrent();
  } else {
    return readStdinLines();
  }
}

export function parseHeaderLine(line: string): Header {
  const trimmed = line.trim();
  const match = trimmed.match(/^id\s+(\d+),\s+type\s+(.+)$/);
  if (!match) {
    throw new Error(`Failed to parse header line: "${line}"`);
  }

  return {
    id: parseInt(match[1]),
    type: match[2],
  };
}

export function parseAttributeLine(line: string): Attribute {
  const trimmed = line.trim();
  const match = trimmed.match(/^([\w.]+)\s*=\s*"([^"]*)"$/);
  if (!match) {
    throw new Error(`Failed to parse attribute line: "${line}"`);
  }

  return {
    key: match[1],
    value: match[2],
  };
}

export function isHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("id ");
}

export async function* parseItems(
  lines: AsyncIterable<string> = listDetected(),
): AsyncGenerator<Item> {
  let currentItem: Item | null = null;

  for await (const line of lines) {
    if (isHeaderLine(line)) {
      if (currentItem) {
        yield currentItem;
      }

      const header = parseHeaderLine(line);
      currentItem = {
        id: header.id,
        type: header.type,
        attributes: [],
      };
    } else {
      const attr = parseAttributeLine(line);
      if (!currentItem) {
        throw new Error(`Attribute line "${line}" found without preceding header`);
      }
      
      currentItem.attributes.push(attr);
    }
  }

  if (currentItem) {
    yield currentItem;
  }
}
