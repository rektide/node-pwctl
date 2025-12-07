#!/usr/bin/env node

import * as process from "node:process";
import { createInterface } from "node:readline";
import { spawn } from "child_process";
import { promises as fs } from "node:fs";
import { cli, define } from "gunshi";

export interface Header {
  id: number;
  type: string;
}

export type Attributes = Record<string, string>;

export class PwDevice {
  id: number;
  type: string;
  attributes: Attributes;

  constructor(id: number, type: string, attributes: Attributes = {}) {
    this.id = id;
    this.type = type;
    this.attributes = attributes;
  }

  toJSON(): Record<string, any> {
    return {
      id: this.id,
      type: this.type,
      attributes: this.attributes,
    };
  }

  toYAML(): string {
    const yamlLines: string[] = [];
    yamlLines.push(`- id: ${this.id}`);
    yamlLines.push(`  type: ${this.type}`);

    for (const [key, value] of Object.entries(this.attributes)) {
      yamlLines.push(`  ${key}: "${value}"`);
    }

    return yamlLines.join("\n");
  }

  static async *parsePwDevices(
    lines: AsyncIterable<string> = listDetected(),
  ): AsyncGenerator<PwDevice> {
    let currentPwDevice: PwDevice | null = null;

    for await (const line of lines) {
      if (isHeaderLine(line)) {
        if (currentPwDevice) {
          yield currentPwDevice;
        }

        const header = parseHeaderLine(line);
        currentPwDevice = new PwDevice(header.id, header.type, {});
      } else {
        if (!currentPwDevice) {
          throw new Error(`Attribute line "${line}" found without preceding header`);
        }

        parseAttributeLine(line, currentPwDevice.attributes);
      }
    }

    if (currentPwDevice) {
      yield currentPwDevice;
    }
  }
}

export interface Device extends PwDevice {}

export const parsePwDevices = PwDevice.parsePwDevices;

export function readLines(stream: NodeJS.ReadableStream = process.stdin): AsyncIterable<string> {
  return createInterface({
    input: stream,
    crlfDelay: Infinity,
  });
}

export function listCurrent(): AsyncIterable<string> {
  const child = spawn("pw-cli", ["ls"], {
    stdio: ["ignore", "pipe", "inherit"],
  });

  return readLines(child.stdout!);
}

export function listDetected(): AsyncIterable<string> {
  if (process.stdin.isTTY) {
    return listCurrent();
  } else {
    return readLines();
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

export function parseAttributeLine(line: string, attributes: Attributes = {}): Attributes {
  const trimmed = line.trim();
  const match = trimmed.match(/^([\w.]+)\s*=\s*"([^"]*)"$/);
  if (!match) {
    throw new Error(`Failed to parse attribute line: "${line}"`);
  }

  attributes[match[1]] = match[2];
  return attributes;
}

export function isHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("id ");
}

export const listCommand = define({
  name: "list",
  main: true,
  description: "List PipeWire devices",
  options: {
    yaml: {
      type: "boolean",
      description: "Output in YAML format instead of JSON",
      default: false,
    },
  },
  async run(ctx: any): Promise<void> {
    const items = [];

    for await (const item of PwDevice.parsePwDevices()) {
      items.push(item);
    }

    if (ctx.opts.yaml) {
      for (const item of items) {
        console.log(item.toYAML());
      }
    } else {
      console.log(
        JSON.stringify(
          items.map((item) => item.toJSON()),
          null,
          2,
        ),
      );
    }
  },
});

const program = {
  name: "pwctl",
  version: "1.0.0",
  description: "PipeWire control tools",
  subCommands: {
    list: listCommand,
  },
};

fs.realpath(process.argv[1]).then(resolvedPath => {
  if (import.meta.url === `file://${resolvedPath}`) {
    cli(process.argv.slice(2), listCommand, program).catch(console.error);
  }
}).catch(() => {
  // If realpath fails, just continue without running CLI
});
