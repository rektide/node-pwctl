#!/usr/bin/env node

import * as process from "node:process";
import { promises as fs } from "node:fs";
import { cli, type Command, define } from "gunshi";

export const program = {
  name: "pwctl",
  version: "1.0.0",
  description: "PipeWire control tools",
  subCommands: {},
};

export async function guardMain(importMeta: ImportMeta = import.meta): Promise<void> {
  const resolvedPath = await fs.realpath(process.argv[1]);
  if (importMeta.url !== `file://${resolvedPath}`) {
    throw new Error("Not main module");
  }
}

type Zalgo<T> = T | Promise<T>;

export async function runCommand(command: Zalgo<Command>): Promise<string | undefined> {
  const resolvedCommand = await Promise.resolve(command);
  const cliArgs = process.argv.slice(2);
  return cli(cliArgs, resolvedCommand, program);
}

export async function runCommandIfMain(
  importMeta: ImportMeta,
  command: Zalgo<Command>,
): Promise<void> {
  try {
    await guardMain(importMeta);
  } catch (error) {
    return;
  }

  await runCommand(command);
}

export async function gatherCommands(
  ...modulePromises: Array<Promise<any>>
): Promise<Record<string, Command>> {
  const commands: Record<string, Command> = {};

  for (const modulePromise of modulePromises) {
    const module = await modulePromise;
    const commandExports = Object.keys(module).filter((key) => key.endsWith("Command"));

    for (const commandExport of commandExports) {
      const commandName = commandExport.replace(/Command$/, "");
      commands[commandName] = module[commandExport];
    }
  }

  return commands;
}

export async function main(): Promise<void> {
  try {
    await guardMain();
  } catch (error) {
    return;
  }

  const subCommands = await gatherCommands(import("./list.ts"));
  program.subCommands = subCommands;
  await runCommand(subCommands.list);
}

main();
