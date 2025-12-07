#!/usr/bin/env node

import * as process from "node:process"
import { createInterface } from "node:readline"
import { spawn } from "node:child_process"
import { define } from "gunshi"
import { runCommandIfMain } from "./pwctl.ts"

export interface Header {
	id: number
	type: string
}

export type Attributes = Record<string, any>

export class PwDevice {
	id: number
	type: string
	attributes: Attributes

	constructor(id: number, type: string, attributes: Attributes = {}) {
		this.id = id
		this.type = type
		this.attributes = attributes
	}

	toJSON(): Record<string, any> {
		return {
			id: this.id,
			type: this.type,
			attributes: this.attributes,
		}
	}

	toYAML(): string {
		const yamlLines: string[] = []
		yamlLines.push(`- id: ${this.id}`)
		yamlLines.push(`  type: ${this.type}`)

		const formatValue = (val: any, indent: string = ""): string => {
			if (typeof val === "string") {
				return `"${val}"`
			} else if (typeof val === "object" && val !== null) {
				const nestedLines: string[] = []
				for (const [k, v] of Object.entries(val)) {
					nestedLines.push(`${indent}  ${k}: ${formatValue(v, indent + "  ")}`)
				}
				return `\n${nestedLines.join("\n")}`
			}
			return String(val)
		}

		for (const [key, value] of Object.entries(this.attributes)) {
			yamlLines.push(`  ${key}: ${formatValue(value, "  ")}`)
		}

		return yamlLines.join("\n")
	}

	toJSONString(options?: { prefix?: string; suffix?: string }): string {
		const json = JSON.stringify(this.toJSON(), null, "\t")
		return (options?.prefix || "") + json + (options?.suffix || "")
	}

	static async *parsePwDevices(
		lines: AsyncIterable<string> = listDetected(),
	): AsyncGenerator<PwDevice> {
		let currentPwDevice: PwDevice | null = null

		for await (const line of lines) {
			if (isHeaderLine(line)) {
				if (currentPwDevice) {
					yield currentPwDevice
				}

				const header = parseHeaderLine(line)
				currentPwDevice = new PwDevice(header.id, header.type, {})
			} else {
				if (!currentPwDevice) {
					throw new Error(`Attribute line "${line}" found without preceding header`)
				}

				parseAttributeLine(line, currentPwDevice.attributes)
			}
		}

		if (currentPwDevice) {
			yield currentPwDevice
		}
	}

	static async *toJSONLines(devices: AsyncIterable<PwDevice>): AsyncGenerator<string> {
		let previousDevice: PwDevice | null = null
		let first = true

		for await (const device of devices) {
			if (previousDevice) {
				const suffix = first ? "" : ","
				const prefix = first ? "[" : ""
				yield previousDevice.toJSONString({ prefix, suffix })
				first = false
			}
			previousDevice = device
		}

		if (previousDevice) {
			if (first) {
				yield "[" + previousDevice.toJSONString() + "\n]"
			} else {
				yield previousDevice.toJSONString() + "\n]"
			}
		} else {
			yield "[]"
		}
	}

	static async *toYAMLLines(devices: AsyncIterable<PwDevice>): AsyncGenerator<string> {
		for await (const device of devices) {
			yield device.toYAML()
		}
	}
}

export const parsePwDevices = PwDevice.parsePwDevices
export const toJSONLines = PwDevice.toJSONLines
export const toYAMLLines = PwDevice.toYAMLLines

export interface Device extends PwDevice {}

export function readLines(stream: NodeJS.ReadableStream = process.stdin): AsyncIterable<string> {
	return createInterface({
		input: stream,
		crlfDelay: Infinity,
	})
}

export function listCurrent(): AsyncIterable<string> {
	const child = spawn("pw-cli", ["ls"], {
		stdio: ["ignore", "pipe", "inherit"],
	})

	return readLines(child.stdout!)
}

export function listDetected(): AsyncIterable<string> {
	if (process.stdin.isTTY) {
		return listCurrent()
	} else {
		return readLines()
	}
}

export function parseHeaderLine(line: string): Header {
	const trimmed = line.trim()
	const match = trimmed.match(/^id\s+(\d+),\s+type\s+(.+)$/)
	if (!match) {
		throw new Error(`Failed to parse header line: "${line}"`)
	}

	return {
		id: parseInt(match[1]),
		type: match[2],
	}
}

export function parseAttributeLine(line: string, attributes: Attributes = {}): Attributes {
	const trimmed = line.trim()
	const match = trimmed.match(/^([\w.-]+)\s*=\s*"([^"]*)"$/)
	if (!match) {
		throw new Error(`Failed to parse attribute line: "${line}"`)
	}

	const key = match[1]
	const value = match[2]

	if (key.includes(".")) {
		const parts = key.split(".")
		let current: any = attributes
		for (let i = 0; i < parts.length - 1; i++) {
			const part = parts[i]
			if (!current[part]) {
				current[part] = {}
			}
			current = current[part]
		}
		current[parts[parts.length - 1]] = value
	} else {
		attributes[key] = value
	}

	return attributes
}

export function isHeaderLine(line: string): boolean {
	const trimmed = line.trim()
	return trimmed.startsWith("id ")
}

export const listCommand = define({
	name: "list",
	main: true,
	description: "List PipeWire devices",
	args: {
		yaml: {
			type: "boolean",
			description: "Output in YAML format instead of JSON",
			default: false,
		},
	},
	async run(ctx: any): Promise<void> {
		const lines = ctx.values.yaml
			? toYAMLLines(PwDevice.parsePwDevices())
			: toJSONLines(PwDevice.parsePwDevices())

		for await (const line of lines) {
			console.log(line)
		}
	},
})

runCommandIfMain(import.meta, listCommand)
