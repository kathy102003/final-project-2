import 'server-only'

import zlib from 'node:zlib'

export function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
}

export function extractDocxText(buffer: Buffer): string {
  // Locate the End of Central Directory (PK\x05\x06) to read accurate compressed sizes even when data descriptors are used.
  let eocdOffset = -1
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }

  let xmlText = ''
  if (eocdOffset !== -1) {
    const cdSize = buffer.readUInt32LE(eocdOffset + 12)
    const cdOffset = buffer.readUInt32LE(eocdOffset + 16)
    let cursor = cdOffset
    const end = Math.min(buffer.length, cdOffset + cdSize)

    while (cursor + 46 <= end && buffer.readUInt32LE(cursor) === 0x02014b50) {
      const compressionMethod = buffer.readUInt16LE(cursor + 10)
      const compressedSize = buffer.readUInt32LE(cursor + 20)
      const fileNameLength = buffer.readUInt16LE(cursor + 28)
      const extraLength = buffer.readUInt16LE(cursor + 30)
      const commentLength = buffer.readUInt16LE(cursor + 32)
      const localHeaderOffset = buffer.readUInt32LE(cursor + 42)
      const entryName = buffer.toString('utf8', cursor + 46, cursor + 46 + fileNameLength)

      if (entryName === 'word/document.xml' && localHeaderOffset + 30 <= buffer.length) {
        const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26)
        const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28)
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen
        const compressed = buffer.subarray(dataStart, dataStart + compressedSize)
        const raw = compressionMethod === 8 ? zlib.inflateRawSync(compressed) : compressed
        xmlText = raw.toString('utf8')
        break
      }
      cursor += 46 + fileNameLength + extraLength + commentLength
    }
  }

  if (!xmlText) {
    throw new Error('Could not read word/document.xml from this .docx file.')
  }

  return decodeXmlEntities(
    xmlText
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<\/w:tr>/g, '\n')
      .replace(/<w:tab[^>]*\/>/g, '\t')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function extractPdfTextFallback(buffer: Buffer): string {
  const chunks: string[] = []
  const raw = buffer.toString('latin1')

  // Decompress FlateDecode streams and collect parenthesized PDF text literals.
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g
  let match: RegExpExecArray | null
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamBytes = Buffer.from(match[1], 'latin1')
    let textStream = ''
    try {
      textStream = zlib.inflateSync(streamBytes).toString('latin1')
    } catch {
      textStream = match[1]
    }
    const textLiterals = textStream.match(/\((?:\\.|[^()\\]){2,240}\)\s*(?:Tj|'|")|\[(?:[\s\S]{1,800}?)\]\s*TJ/g)
    if (!textLiterals) continue
    for (const block of textLiterals) {
      const inner = block.match(/\((?:\\.|[^()\\])+\)/g)
      if (!inner) continue
      const line = inner
        .map((part) =>
          part
            .slice(1, -1)
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, '')
            .replace(/\\t/g, ' ')
            .replace(/\\([()\\])/g, '$1'),
        )
        .join('')
      if (/[a-zA-Z0-9@]/.test(line)) chunks.push(line)
    }
  }

  const combined = chunks.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  if (combined.length >= 40) return combined.slice(0, 30_000)

  // Last-resort ASCII printable scan for uncompressed PDFs.
  const printable = raw.match(/[A-Za-z0-9@._,+\-/():;'" ]{5,}/g) || []
  return printable
    .filter((token) => !/^(?:endobj|endstream|stream|obj|xref|trailer|FlateDecode|FontDescriptor)$/i.test(token.trim()))
    .join(' ')
    .slice(0, 20_000)
}
