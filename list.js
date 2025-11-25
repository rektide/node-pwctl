#!/usr/bin/env node

import process from "node:process"
import { createInterface } from "node:readline"

export async function* readStdinLines() {
	const rl = createInterface({
		input: process.stdin,
		crlfDelay: Infinity,
	})

	for await (const line of rl) {
		yield line
	}
}

export function parseHeaderLine(line) {
	const trimmed = line.trim()
	const match = trimmed.match(/^id\s+(\d+),\s+type\s+(.+)$/)
	if (!match) return null

	return {
		id: parseInt(match[1]),
		type: match[2],
	}
}

export function parseAttributeLine(line) {
	const trimmed = line.trim()
	const match = trimmed.match(/^([\w.]+)\s*=\s*"([^"]*)"$/)
	if (!match) return null

	return {
		key: match[1],
		value: match[2],
	}
}

export function isHeaderLine(line) {
	const trimmed = line.trim()
	return trimmed.startsWith("id ")
}

export async function* parseItems() {
	let currentItem = null

	for await (const line of readStdinLines()) {
		if (isHeaderLine(line)) {
			if (currentItem) {
				yield currentItem
			}

			const header = parseHeaderLine(line)
			if (header) {
				currentItem = {
					id: header.id,
					type: header.type,
					attributes: [],
				}
			}
		} else {
			const attr = parseAttributeLine(line)
			if (attr && currentItem) {
				currentItem.attributes.push(attr)
			}
		}
	}

	if (currentItem) {
		yield currentItem
	}
}