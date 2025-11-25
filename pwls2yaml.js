#!/usr/bin/env node

import { parseItems } from "./list.js"

function toYaml(item) {
	const yamlLines = []
	yamlLines.push(`- id: ${item.id}`)
	yamlLines.push(`  type: ${item.type}`)

	for (const attr of item.attributes) {
		yamlLines.push(`  ${attr.key}: "${attr.value}"`)
	}

	return yamlLines.join("\n")
}

async function main() {
	for await (const item of parseItems()) {
		console.log(toYaml(item))
	}
}

main().catch(console.error)
