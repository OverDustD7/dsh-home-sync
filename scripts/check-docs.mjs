import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export function validateDoc(file, bytes) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  if (/\uFFFD|[\uE000-\uF8FF]|\u7ee0\u20ac|\u935a\u5c7e|\u9286\u4e63|\u951b\u5c7e|\u9225\?/.test(text)) {
    throw new Error(`${file}: corrupted text detected; restore the original UTF-8 content`)
  }
  const link = file === 'README.md'
    ? '[\u7b80\u4f53\u4e2d\u6587](README.zh-CN.md)'
    : '[English](README.md) | \u7b80\u4f53\u4e2d\u6587'
  if (!text.split(/\r?\n/).slice(0, 10).join('\n').includes(link)) {
    throw new Error(`${file}: language navigation is missing or corrupted`)
  }
  if ((text.match(/^```/gm) || []).length % 2) throw new Error(`${file}: unclosed code fence`)
  const required = {
    'README.md': [
      '## Status and support', '## Requirements', '## Installation', '## Quick start',
      '## Configuration, data and permissions', '## Upgrade and uninstall',
      '## Limitations and troubleshooting', '## Development', '## Feedback and security',
      '## License and third-party notices',
    ],
    'README.zh-CN.md': [
      '## \u53d1\u5e03\u4e0e\u7ef4\u62a4\u72b6\u6001', '## \u73af\u5883\u8981\u6c42', '## \u5b89\u88c5',
      '## \u5feb\u901f\u4f7f\u7528', '## \u914d\u7f6e\u3001\u6570\u636e\u4e0e\u6743\u9650',
      '## \u5347\u7ea7\u4e0e\u5378\u8f7d', '## \u5df2\u77e5\u9650\u5236\u4e0e\u6392\u9519',
      '## \u5f00\u53d1\u4e0e\u8be6\u7ec6\u6587\u6863', '## \u53cd\u9988\u4e0e\u5b89\u5168\u62a5\u544a',
      '## \u8bb8\u53ef\u8bc1\u4e0e\u7b2c\u4e09\u65b9\u8bf4\u660e',
    ],
  }
  for (const heading of required[file] ?? []) {
    if (!text.includes(heading)) throw new Error(`${file}: missing or corrupted heading`)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  for (const file of ['README.md', 'README.zh-CN.md']) validateDoc(file, fs.readFileSync(path.join(root, file)))
  console.log('README UTF-8 content, language links, and code fences verified.')
}
