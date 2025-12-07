#!/usr/bin/env node

import { parseItems, Item, Attribute } from "./list.js"

interface JsonItem {
	id: number;
	type: string;
	attributes: Record<string, string>;
}

async function main(): Promise<void> {
	const items: JsonItem[] = []
	
	for await (const item of parseItems()) {
		const jsonItem: JsonItem = {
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