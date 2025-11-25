#!/usr/bin/env node

import { spawn } from 'child_process'
import { parseItems } from './list.js'

async function main() {
  const pattern = process.argv[2]
  
  if (!pattern) {
    console.error('Usage: pw-find <pattern>')
    process.exit(1)
  }

  const regex = new RegExp(pattern, 'i')
  const items = []
  
  for await (const item of parseItems()) {
    const description = item.attributes.find(attr => attr.key === 'node.description')?.value || ''
    
    if (regex.test(description)) {
      console.log(item.id)
    }
  }
}

main().catch(console.error)