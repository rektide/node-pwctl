#!/usr/bin/env node

import { parseItems } from "./list.js"

async function main() {
	const items = []
	
	for await (const item of parseItems()) {
		const jsonItem = {
			id: item.id,
			type: item.type,
			attributes: {}
		}
		
		for (const attr of item.attributes) {
			jsonItem.attributes[attr.key] = attr.value
		}
		
		items.push(jsonItem)
	}
	
	console.log(JSON.stringify(items, null, 2))
}

main().catch(console.error)