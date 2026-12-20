/* PowerBA .pbix DataModel decoder (browser + node, no dependencies).
 *
 * decode(input) -> Promise<{tables:{name:{columns,rows,rowCount}},
 *                            measures:[{table,name,expression}],
 *                            relationships:[{fromTable,fromColumn,toTable,toColumn,active}]}>
 * input: ArrayBuffer / Uint8Array / Blob of a .pbix file (or a raw DataModel
 * stream). columns are names, rows are arrays of values in column order.
 * Dates are ISO strings ("2020-02-09", with a time part when non-midnight),
 * BLANK is null, currency is a plain number.
 *
 * Pipeline: ZIP -> DataModel member -> XPress9 decompress -> ABF backup
 * container -> metadata.sqlitedb (minimal SQLite reader below) -> VertiPaq
 * column segments (.idf/.idfmeta) + dictionaries (.dictionary).
 *
 * Provenance / attribution:
 * - Overall DataModel/ABF/metadata/VertiPaq approach ported from PBIXRay
 *   (MIT, Copyright (c) 2024 Igor Cotruta, https://github.com/Hugoberry/pbixray),
 *   reimplemented here in original JavaScript.
 * - XPress9 has no public specification; the decoder below follows the
 *   format of Microsoft's MIT-licensed Extensible Storage Engine codec
 *   (dev/ese/src/_xpress9/, Copyright (c) Microsoft Corporation), which is
 *   also what PBIXRay's xpress9 dependency wraps. Reimplemented, not copied.
 * - Dictionary string pages: canonical Huffman per MS-XLDM string store
 *   layout (nibble-packed code lengths, byte-pair-swapped MSB-first stream).
 * - SQLite file format per https://sqlite.org/fileformat2.html.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PbixModel = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class PbixError extends Error {}

  // ---------- byte helpers ----------
  const u16le = (b, o) => b[o] | (b[o + 1] << 8);
  const u32le = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  const i32le = (b, o) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24);
  function u64leNum(b, o) { // exact enough for sizes/counts (< 2^53)
    return u32le(b, o) + u32le(b, o + 4) * 4294967296;
  }
  const utf8 = new TextDecoder('utf-8');
  const utf16le = new TextDecoder('utf-16le');
  function decodeUtf16(b) {
    // TextDecoder wants even length; drop a trailing odd byte.
    return utf16le.decode(b.length & 1 ? b.subarray(0, b.length - 1) : b);
  }
  function xmlUnescape(s) {
    return s.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1));
      return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e];
    });
  }
  function xmlTag(xml, tag) {
    const m = xml.match(new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>'));
    return m ? xmlUnescape(m[1]) : null;
  }
  function xmlBlocks(xml, tag) {
    const out = [];
    const re = new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>', 'g');
    let m;
    while ((m = re.exec(xml))) out.push(m[1]);
    return out;
  }

  // ---------- LSB-first bit reader (XPress9) ----------
  class BitReaderLSB {
    constructor(bytes, start, end) {
      this.b = bytes; this.pos = start; this.end = end == null ? bytes.length : end;
      this.acc = 0; this.accBits = 0; this.totalBits = 0;
    }
    refill() {
      while (this.accBits <= 24 && this.pos < this.end) {
        this.acc = (this.acc | (this.b[this.pos++] << this.accBits)) >>> 0;
        this.accBits += 8;
      }
    }
    peek(n) {
      this.refill();
      return n === 0 ? 0 : (this.acc & ((1 << n) - 1)) >>> 0;
    }
    drop(n) {
      this.acc >>>= n; this.accBits -= n; this.totalBits += n;
      if (this.accBits < 0) { // consumed past buffered bits: pull more bytes
        while (this.accBits < 0 && this.pos < this.end) {
          this.acc = (this.acc | (this.b[this.pos++] << (this.accBits + 8))) >>> 0;
          this.accBits += 8;
        }
        if (this.accBits < 0) throw new PbixError('XPress9 bitstream overrun');
      }
    }
    read(n) {
      if (n === 0) return 0;
      if (n <= 24) { const v = this.peek(n); this.drop(n); return v; }
      const lo = this.read(24);
      return lo + this.read(n - 24) * 16777216;
    }
    readBit() { return this.read(1); }
  }

  // ---------- canonical Huffman ----------
  // Codewords are assigned in (length, symbol) order. In the XPress9 stream a
  // codeword is written reversed into the LSB-first stream, so the first bit
  // read is the codeword's most significant bit; the root table is therefore
  // indexed by the bit-reversed peek.
  function reverseBits(v, n) {
    let r = 0;
    for (let i = 0; i < n; i++) { r = (r << 1) | (v & 1); v >>>= 1; }
    return r;
  }
  class CanonicalHuffman {
    constructor(lengths) {
      this.lengths = lengths;
      this.maxLen = 0;
      this.count = new Array(64).fill(0);
      let present = 0, only = -1;
      for (let s = 0; s < lengths.length; s++) {
        if (lengths[s]) { this.count[lengths[s]]++; present++; only = s; if (lengths[s] > this.maxLen) this.maxLen = lengths[s]; }
      }
      if (!present) throw new PbixError('empty Huffman table');
      this.single = present === 1 ? only : -1;
      // canonical first code per length
      this.firstCode = new Array(64).fill(0);
      this.firstIndex = new Array(64).fill(0);
      let code = 0, idx = 0;
      this.sorted = [];
      for (let len = 1; len <= this.maxLen; len++) {
        this.firstCode[len] = code;
        this.firstIndex[len] = idx;
        for (let s = 0; s < lengths.length; s++) if (lengths[s] === len) this.sorted.push(s);
        idx += this.count[len];
        code = (code + this.count[len]) << 1;
      }
      // root lookup table over reversed peek bits
      this.rootBits = Math.min(12, this.maxLen);
      this.table = new Int32Array(1 << this.rootBits).fill(-1);
      if (this.single >= 0) {
        this.table.fill((this.single << 6) | Math.min(lengths[this.single], this.rootBits));
      } else {
        code = 0;
        const next = this.firstCode.slice();
        for (let len = 1; len <= this.maxLen; len++) {
          for (let s = 0; s < lengths.length; s++) {
            if (lengths[s] !== len) continue;
            const c = next[len]++;
            if (len <= this.rootBits) {
              const base = reverseBits(c, len);
              const step = 1 << len;
              for (let e = base; e < this.table.length; e += step) this.table[e] = (s << 6) | len;
            }
          }
        }
      }
    }
    decodeLSB(reader) {
      const entry = this.table[reader.peek(this.rootBits)];
      if (entry >= 0) {
        let len = entry & 63;
        reader.drop(len);
        if (this.single >= 0 && this.lengths[this.single] > len) {
          reader.drop(this.lengths[this.single] - len);
        }
        return entry >> 6;
      }
      // slow path: codeword longer than the root table
      let code = 0;
      for (let len = 1; len <= this.maxLen; len++) {
        code = (code << 1) | reader.readBit();
        const off = code - this.firstCode[len];
        if (off >= 0 && off < this.count[len]) return this.sorted[this.firstIndex[len] + off];
      }
      throw new PbixError('invalid Huffman codeword');
    }
  }

  // XPress9 encoded Huffman length table (alphabetSize symbols).
  function readXpress9LengthTable(reader, alphabetSize) {
    const MAXLEN = 27, FILL = 28, ZERO_REPT = 29, PREV = 30, ROW0 = 31, ROW1 = 32;
    const mode = reader.read(3);
    const lengths = new Uint8Array(alphabetSize);
    if (mode === 0) { // stored flat lengths
      const msb = 31 - Math.clz32(alphabetSize);
      const shortCount = (1 << (msb + 1)) - alphabetSize;
      for (let i = 0; i < alphabetSize; i++) lengths[i] = i < shortCount ? msb : msb + 1;
      return lengths;
    }
    if (mode !== 1) throw new PbixError('unknown XPress9 Huffman table encoding ' + mode);
    // small table: code lengths for the 33 length-symbols, delta coded
    const small = new Uint8Array(33);
    let prev = 4;
    for (let i = 0; i < 33; i++) {
      if (reader.readBit() === 0) { small[i] = prev; continue; }
      let k = reader.read(3);
      if (k >= prev) { k += 1; if (k > 8) throw new PbixError('bad XPress9 small Huffman table'); }
      small[i] = k; prev = k;
    }
    const smallHuff = new CanonicalHuffman(small);
    const BOUNDARY = 16;
    let prevSymbol = 8;
    let i = 0;
    while (i < alphabetSize) {
      const sym = smallHuff.decodeLSB(reader);
      if (sym <= MAXLEN) {
        lengths[i++] = sym;
        if (sym !== 0) prevSymbol = sym;
      } else if (sym === FILL) {
        do { lengths[i++] = 0; } while (i < alphabetSize && (i & (BOUNDARY - 1)) !== 0);
      } else if (sym === ZERO_REPT) {
        let k = reader.read(2);
        let count = k + 5;
        if (k === 3) {
          do { k = reader.read(3); count += k; } while (k === 7);
        }
        if (i + count > alphabetSize) throw new PbixError('XPress9 Huffman zero run overruns alphabet');
        while (count-- > 0) lengths[i++] = 0;
      } else if (sym === PREV) {
        lengths[i++] = prevSymbol;
      } else if (sym === ROW0 || sym === ROW1) {
        if (i < BOUNDARY) throw new PbixError('XPress9 Huffman row reference before first row');
        const v = lengths[i - BOUNDARY] + (sym === ROW1 ? 1 : 0);
        if (v === 0 || v > MAXLEN) throw new PbixError('bad XPress9 Huffman row length');
        lengths[i++] = v; prevSymbol = v;
      } else {
        throw new PbixError('bad XPress9 Huffman length symbol ' + sym);
      }
    }
    return lengths;
  }

  // ---------- XPress9 session decoder ----------
  const XPRESS9_MAGIC = 0x4e86d72a;
  const SHORT_ALPHABET = 256 + ((24 + 4) << 4); // 704
  const LONG_ALPHABET = 256;
  const MAX_LONG_LENGTH = 256 - 24; // 232

  class Xpress9Session {
    constructor() {
      this.out = new Uint8Array(1 << 20);
      this.length = 0;
      this.blockIndex = 0;
      this.sessionSignature = null;
      this.params = null; // {windowLog2, mtfCount, ptrMin, mtfMin}
    }
    ensure(extra) {
      if (this.length + extra <= this.out.length) return;
      let cap = this.out.length;
      while (cap < this.length + extra) cap *= 2;
      const next = new Uint8Array(cap);
      next.set(this.out.subarray(0, this.length));
      this.out = next;
    }
    // Decompress one chunk (a sequence of XPress9 blocks); returns bytes added.
    decompressChunk(chunk, expectedSize) {
      let offset = 0;
      const startLength = this.length;
      while (offset < chunk.length) {
        if (chunk.length - offset < 32) throw new PbixError('truncated XPress9 block header');
        const magic = u32le(chunk, offset);
        if (magic !== XPRESS9_MAGIC) throw new PbixError('bad XPress9 block magic 0x' + magic.toString(16));
        const origSize = u32le(chunk, offset + 4);
        const compSizeBits = u32le(chunk, offset + 8);
        const flags = u32le(chunk, offset + 12);
        const sessionSig = u32le(chunk, offset + 20);
        const blockSig = u32le(chunk, offset + 24);
        if (this.sessionSignature === null) this.sessionSignature = sessionSig;
        else if (sessionSig !== this.sessionSignature) throw new PbixError('XPress9 session signature mismatch');
        if (blockSig !== this.blockIndex) throw new PbixError('XPress9 block index mismatch');
        const params = {
          windowLog2: ((flags >> 13) & 7) + 16,
          mtfCount: ((flags >> 16) & 3) << 1,
          ptrMin: ((flags >> 18) & 1) + 3,
          mtfMin: ((flags >> 19) & 1) + 2,
        };
        if (params.mtfCount > 4) throw new PbixError('bad XPress9 MTF count');
        if (this.params) {
          for (const k of Object.keys(params)) {
            if (this.params[k] !== params[k]) throw new PbixError('XPress9 block parameters changed mid-session');
          }
        } else this.params = params;
        const blockBytes = Math.ceil(compSizeBits / 8);
        if (offset + blockBytes > chunk.length) throw new PbixError('truncated XPress9 block');
        this.decodeBlock(chunk, offset + 32, offset + blockBytes, origSize, params);
        offset += blockBytes;
        this.blockIndex++;
        if (expectedSize != null && this.length - startLength >= expectedSize) break;
      }
      const produced = this.length - startLength;
      if (expectedSize != null && produced !== expectedSize) {
        throw new PbixError('XPress9 chunk produced ' + produced + ' bytes, expected ' + expectedSize);
      }
      return produced;
    }
    decodeBlock(chunk, start, end, origSize, params) {
      const reader = new BitReaderLSB(chunk, start, end);
      // MTF state precedes the Huffman tables in every block.
      const mtf = new Array(params.mtfCount).fill(0);
      let mtfLastPtr = 0;
      if (params.mtfCount > 0) {
        mtfLastPtr = reader.readBit();
        for (let i = 0; i < params.mtfCount; i++) {
          const msb = reader.read(5);
          if (msb >= params.windowLog2) throw new PbixError('bad XPress9 MTF offset');
          mtf[i] = reader.read(msb) + (1 << msb);
        }
      }
      const shortHuff = new CanonicalHuffman(readXpress9LengthTable(reader, SHORT_ALPHABET));
      const longHuff = new CanonicalHuffman(readXpress9LengthTable(reader, LONG_ALPHABET));
      this.ensure(origSize);
      const blockEnd = this.length + origSize;
      const out = this.out;
      while (this.length < blockEnd) {
        let sym = shortHuff.decodeLSB(reader);
        if (sym < 256) {
          out[this.length++] = sym;
          mtfLastPtr = 0;
          continue;
        }
        sym -= 256;
        let length = sym & 15;
        const slot = sym >> 4;
        if (length === 15) {
          let longSym = longHuff.decodeLSB(reader);
          if (longSym >= MAX_LONG_LENGTH) {
            const bits = longSym - MAX_LONG_LENGTH;
            longSym = reader.read(bits) + (1 << bits) + (MAX_LONG_LENGTH - 1);
          }
          length = longSym + 15;
        }
        let offset;
        if (slot < params.mtfCount) {
          length += params.mtfMin;
          // Move-to-front: after a pointer the implicit first entry is
          // skipped, so slot s names mtf[s+1]; otherwise it names mtf[s].
          const idx = mtfLastPtr ? slot + 1 : slot;
          if (idx >= params.mtfCount) throw new PbixError('bad XPress9 MTF slot');
          offset = mtf[idx];
          for (let i = idx; i > 0; i--) mtf[i] = mtf[i - 1];
          mtf[0] = offset;
        } else {
          length += params.ptrMin;
          const msb = slot - params.mtfCount;
          offset = reader.read(msb) + (1 << msb);
          for (let i = params.mtfCount - 1; i > 0; i--) mtf[i] = mtf[i - 1];
          if (params.mtfCount) mtf[0] = offset;
        }
        if (offset === 0 || offset > this.length) throw new PbixError('XPress9 match offset out of range');
        if (this.length + length > blockEnd) throw new PbixError('XPress9 match overruns block');
        let src = this.length - offset;
        for (let i = 0; i < length; i++) out[this.length++] = out[src++];
        mtfLastPtr = 1;
      }
    }
    result() { return this.out.slice(0, this.length); }
  }

  // DataModel member -> decompressed ABF bytes.
  function decompressDataModel(data) {
    const head = decodeUtf16(data.subarray(0, Math.min(102, data.length)));
    if (head.includes('STREAM_STORAGE_SIGNATURE')) return data.slice();
    const single = head.includes('This backup was created using XPress9 compression.');
    const multi = head.includes('This backup was created using multithreaded XPrs9.');
    if (!single && !multi) throw new PbixError('unknown DataModel compression signature');
    let pos = 102;
    const readChunk = (session) => {
      if (pos + 8 > data.length) throw new PbixError('truncated DataModel chunk');
      const uncomp = u32le(data, pos), comp = u32le(data, pos + 4);
      pos += 8;
      if (pos + comp > data.length) throw new PbixError('truncated DataModel chunk data');
      session.decompressChunk(data.subarray(pos, pos + comp), uncomp);
      pos += comp;
    };
    if (single) {
      const session = new Xpress9Session();
      while (pos < data.length) readChunk(session);
      return session.result();
    }
    // Multithreaded: prefix groups, then main groups; each group is an
    // independent XPress9 stream (fresh history), output in group order.
    if (pos + 40 > data.length) throw new PbixError('truncated multithreaded DataModel header');
    const mainChunksPerThread = u64leNum(data, pos);
    const prefixChunksPerThread = u64leNum(data, pos + 8);
    const prefixThreadCount = u64leNum(data, pos + 16);
    const mainThreadCount = u64leNum(data, pos + 24);
    pos += 40; // + chunk uncompressed size (unused)
    const parts = [];
    let total = 0;
    const groups = (threadCount, chunksPerThread) => {
      for (let g = 0; g < threadCount; g++) {
        const session = new Xpress9Session();
        for (let c = 0; c < chunksPerThread; c++) readChunk(session);
        const part = session.result();
        parts.push(part); total += part.length;
      }
    };
    groups(prefixThreadCount, prefixChunksPerThread);
    groups(mainThreadCount, mainChunksPerThread);
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  // ---------- XPress8 (per-file ABF compression, MS-XCA plain LZ77) ----------
  // Chunked stream of [u16 uncomp][u16 comp] frames; equal sizes = stored.
  function decompressXpress8Chunked(data, expectedSize) {
    const parts = [];
    let pos = 0, total = 0;
    while (pos < data.length) {
      if (pos + 4 > data.length) throw new PbixError('truncated XPress8 chunk header');
      const uncomp = u16le(data, pos), comp = u16le(data, pos + 2);
      pos += 4;
      if (pos + comp > data.length) throw new PbixError('truncated XPress8 chunk');
      const chunk = data.subarray(pos, pos + comp);
      pos += comp;
      const part = uncomp === comp ? chunk.slice() : decompressXpress8(chunk, uncomp);
      parts.push(part); total += part.length;
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    if (expectedSize != null && total !== expectedSize) {
      throw new PbixError('XPress8 size mismatch: got ' + total + ', expected ' + expectedSize);
    }
    return out;
  }
  function decompressXpress8(data, uncompSize) {
    // MS-XCA plain LZ77: 32-bit flag words (MSB first, 1 = match), match
    // token u16le = ((offset - 1) << 3) | (length - 3), with the extended
    // length ladder nibble -> byte -> u16 -> u32.
    const out = new Uint8Array(uncompSize);
    let outPos = 0, pos = 0;
    let pendingNibble = -1;
    while (outPos < uncompSize) {
      if (pos + 4 > data.length) throw new PbixError('truncated XPress8 flag word');
      let flags = u32le(data, pos); pos += 4;
      for (let i = 0; i < 32 && outPos < uncompSize; i++) {
        const isMatch = flags & 0x80000000;
        flags = (flags << 1) >>> 0;
        if (!isMatch) {
          if (pos >= data.length) throw new PbixError('truncated XPress8 literal');
          out[outPos++] = data[pos++];
          continue;
        }
        if (pos + 2 > data.length) throw new PbixError('truncated XPress8 match');
        const token = u16le(data, pos); pos += 2;
        const offset = (token >> 3) + 1;
        let length = token & 7;
        if (length === 7) {
          let nibble;
          if (pendingNibble >= 0) { nibble = pendingNibble; pendingNibble = -1; }
          else {
            if (pos >= data.length) throw new PbixError('truncated XPress8 length');
            nibble = data[pos] & 15;
            pendingNibble = data[pos] >> 4;
            pos++;
          }
          length += nibble;
          if (nibble === 15) {
            if (pos >= data.length) throw new PbixError('truncated XPress8 length');
            const byte = data[pos++];
            length += byte;
            if (byte === 255) {
              if (pos + 2 > data.length) throw new PbixError('truncated XPress8 length');
              length = u16le(data, pos); pos += 2;
              if (length === 0) {
                if (pos + 4 > data.length) throw new PbixError('truncated XPress8 length');
                length = u32le(data, pos); pos += 4;
              }
            }
          }
        }
        length += 3;
        if (offset > outPos) throw new PbixError('XPress8 match offset out of range');
        let src = outPos - offset;
        for (let j = 0; j < length && outPos < uncompSize; j++) out[outPos++] = out[src++];
      }
    }
    return out;
  }

  // ---------- ABF container ----------
  function parseAbf(buffer) {
    // BackupLogHeader XML sits after the 72-byte stream-storage signature,
    // inside the first 4096-byte page.
    const headerXml = decodeUtf16(buffer.subarray(72, 4096)).replace(/\0+$/, '');
    const header = {
      errorCode: xmlTag(headerXml, 'ErrorCode') === 'true',
      applyCompression: xmlTag(headerXml, 'ApplyCompression') === 'true',
      offset: +xmlTag(headerXml, 'm_cbOffsetHeader'),
      dataSize: +xmlTag(headerXml, 'DataSize'),
    };
    if (!Number.isFinite(header.offset) || !Number.isFinite(header.dataSize)) {
      throw new PbixError('bad ABF backup log header');
    }
    // Virtual directory: XML (UTF-8 or UTF-16 depending on writer).
    const vdBytes = buffer.subarray(header.offset, header.offset + header.dataSize);
    const vdXml = vdBytes[1] === 0 ? decodeUtf16(vdBytes) : utf8.decode(vdBytes);
    const virtualFiles = xmlBlocks(vdXml, 'BackupFile').map(block => ({
      path: xmlTag(block, 'Path'),
      size: +xmlTag(block, 'Size'),
      offset: +xmlTag(block, 'm_cbOffsetHeader'),
    }));
    if (!virtualFiles.length) throw new PbixError('empty ABF virtual directory');
    // Backup log is the last virtual file.
    const logRef = virtualFiles[virtualFiles.length - 1];
    let logBytes = buffer.subarray(logRef.offset, logRef.offset + logRef.size);
    if (header.errorCode) logBytes = logBytes.subarray(0, logBytes.length - 4);
    const logXml = decodeUtf16(logBytes);
    const fileGroups = xmlBlocks(logXml, 'FileGroup').map(block => ({
      persistLocationPath: xmlTag(block, 'PersistLocationPath'),
      files: xmlBlocks(block, 'BackupFile').map(f => ({
        path: xmlTag(f, 'Path'),
        storagePath: xmlTag(f, 'StoragePath'),
        size: +xmlTag(f, 'Size'),
      })),
    }));
    const persistRoot = fileGroups.length > 1 && fileGroups[1].persistLocationPath
      ? fileGroups[1].persistLocationPath + '\\' : null;
    const byStoragePath = new Map(virtualFiles.map(f => [f.path, f]));
    const fileLog = [];
    for (const group of fileGroups) {
      for (const file of group.files) {
        const matched = byStoragePath.get(file.storagePath);
        if (!matched) continue;
        let path = file.path || '';
        if (persistRoot && path.startsWith(persistRoot)) path = path.slice(persistRoot.length);
        fileLog.push({
          path,
          fileName: path.split('\\').pop(),
          storagePath: file.storagePath,
          size: matched.size,
          sizeFromLog: file.size,
          offset: matched.offset,
        });
      }
    }
    const byName = new Map();
    for (const f of fileLog) if (!byName.has(f.fileName)) byName.set(f.fileName, f);
    function getFile(fileName) {
      const ref = byName.get(fileName);
      if (!ref) throw new PbixError('ABF file not found: ' + fileName);
      let slice = buffer.subarray(ref.offset, ref.offset + ref.size - (header.errorCode ? 4 : 0));
      if (header.applyCompression) slice = decompressXpress8Chunked(slice, ref.sizeFromLog);
      return slice;
    }
    return { buffer, fileLog, errorCode: header.errorCode, applyCompression: header.applyCompression, getFile };
  }

  // ---------- minimal SQLite reader ----------
  function sqliteVarint(b, o) {
    let value = 0;
    for (let i = 0; i < 9; i++) {
      const byte = b[o + i];
      if (i === 8) { value = value * 256 + byte; return [value, o + 9]; }
      value = value * 128 + (byte & 127);
      if (!(byte & 128)) return [value, o + i + 1];
    }
    return [value, o + 9];
  }
  class SqliteDb {
    constructor(bytes) {
      if (utf8.decode(bytes.subarray(0, 15)) !== 'SQLite format 3') {
        throw new PbixError('metadata.sqlitedb is not a SQLite database');
      }
      this.b = bytes;
      const pageSize = (bytes[16] << 8) | bytes[17];
      this.pageSize = pageSize === 1 ? 65536 : pageSize;
      this.reserved = bytes[20];
      this.encoding = ((bytes[56] << 24) | (bytes[57] << 16) | (bytes[58] << 8) | bytes[59]) >>> 0 || 1;
      this.tables = new Map();
      for (const row of this.readTableBtree(1)) {
        const [type, name, , rootPage, sql] = row.values;
        if (type === 'table' && rootPage > 0) {
          this.tables.set(name, { rootPage, columns: parseCreateTableColumns(sql || '') });
        }
      }
    }
    pageOffset(page) { return (page - 1) * this.pageSize; }
    record(payload) {
      let [headerLen, p] = sqliteVarint(payload, 0);
      const types = [];
      while (p < headerLen) { const [t, np] = sqliteVarint(payload, p); types.push(t); p = np; }
      const values = [];
      let o = headerLen;
      for (const t of types) {
        if (t === 0) values.push(null);
        else if (t >= 1 && t <= 6) {
          const n = [0, 1, 2, 3, 4, 6, 8][t];
          let v = 0;
          for (let i = 0; i < n; i++) v = v * 256 + payload[o + i];
          if (n && payload[o] & 128) v -= Math.pow(2, n * 8);
          values.push(v); o += n;
        } else if (t === 7) {
          values.push(new DataView(payload.buffer, payload.byteOffset + o, 8).getFloat64(0, false));
          o += 8;
        } else if (t === 8) values.push(0);
        else if (t === 9) values.push(1);
        else if (t >= 12 && t % 2 === 0) {
          const n = (t - 12) / 2;
          values.push(payload.slice(o, o + n)); o += n;
        } else if (t >= 13) {
          const n = (t - 13) / 2;
          const raw = payload.subarray(o, o + n);
          values.push(this.encoding === 2 ? decodeUtf16(raw)
            : this.encoding === 3 ? new TextDecoder('utf-16be').decode(raw)
            : utf8.decode(raw));
          o += n;
        } else values.push(null);
      }
      return values;
    }
    cellPayload(pageStart, cellOffset) {
      const b = this.b;
      let [payloadLen, p] = sqliteVarint(b, cellOffset);
      let rowid;
      [rowid, p] = sqliteVarint(b, p);
      const usable = this.pageSize - this.reserved;
      const maxLocal = usable - 35;
      let local = payloadLen;
      if (payloadLen > maxLocal) {
        const minLocal = Math.floor((usable - 12) * 32 / 255) - 23;
        const k = minLocal + ((payloadLen - minLocal) % (usable - 4));
        local = k <= maxLocal ? k : minLocal;
      }
      let payload = b.subarray(p, p + local);
      if (local < payloadLen) {
        const parts = [payload];
        let got = local;
        let overflowPage = (b[p + local] << 24) | (b[p + local + 1] << 16) | (b[p + local + 2] << 8) | b[p + local + 3];
        overflowPage >>>= 0;
        while (overflowPage && got < payloadLen) {
          const o = this.pageOffset(overflowPage);
          const next = ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
          const take = Math.min(usable - 4, payloadLen - got);
          parts.push(b.subarray(o + 4, o + 4 + take));
          got += take;
          overflowPage = next;
        }
        payload = new Uint8Array(payloadLen);
        let w = 0;
        for (const part of parts) { payload.set(part, w); w += part.length; }
      }
      return { rowid, values: this.record(payload) };
    }
    readTableBtree(page, out) {
      out = out || [];
      const b = this.b;
      const start = this.pageOffset(page);
      const hdr = start + (page === 1 ? 100 : 0);
      const type = b[hdr];
      const cellCount = (b[hdr + 3] << 8) | b[hdr + 4];
      const ptrArray = hdr + (type === 0x05 ? 12 : 8);
      for (let i = 0; i < cellCount; i++) {
        const cellOffset = start + ((b[ptrArray + 2 * i] << 8) | b[ptrArray + 2 * i + 1]);
        if (type === 0x05) {
          const child = ((b[cellOffset] << 24) | (b[cellOffset + 1] << 16) | (b[cellOffset + 2] << 8) | b[cellOffset + 3]) >>> 0;
          this.readTableBtree(child, out);
        } else if (type === 0x0d) {
          out.push(this.cellPayload(start, cellOffset));
        } else {
          throw new PbixError('unsupported SQLite btree page type 0x' + type.toString(16));
        }
      }
      if (type === 0x05) {
        const right = ((b[hdr + 8] << 24) | (b[hdr + 9] << 16) | (b[hdr + 10] << 8) | b[hdr + 11]) >>> 0;
        if (right) this.readTableBtree(right, out);
      }
      return out;
    }
    rows(tableName) {
      const table = this.tables.get(tableName);
      if (!table) return [];
      return this.readTableBtree(table.rootPage).map(({ rowid, values }) => {
        const row = {};
        table.columns.forEach((col, i) => { row[col] = i < values.length ? values[i] : null; });
        if (row.ID == null && table.columns.includes('ID')) row.ID = rowid;
        return row;
      });
    }
    hasColumn(tableName, column) {
      const table = this.tables.get(tableName);
      return !!table && table.columns.includes(column);
    }
  }
  function parseCreateTableColumns(sql) {
    const open = sql.indexOf('(');
    if (open < 0) return [];
    let depth = 0, end = -1, quote = null;
    for (let i = open; i < sql.length; i++) {
      const c = sql[i];
      if (quote) { if (c === quote) quote = null; continue; }
      if (c === "'" || c === '"' || c === '`') quote = c;
      else if (c === '[') quote = ']';
      else if (c === '(') depth++;
      else if (c === ')' && --depth === 0) { end = i; break; }
    }
    if (end < 0) return [];
    const body = sql.slice(open + 1, end);
    const parts = [];
    depth = 0; quote = null;
    let cur = '';
    for (const c of body) {
      if (quote) { cur += c; if (c === quote) quote = null; continue; }
      if (c === "'" || c === '"' || c === '`') { quote = c; cur += c; continue; }
      if (c === '[') { quote = ']'; cur += c; continue; }
      if (c === '(') depth++;
      if (c === ')') depth--;
      if (c === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim()) parts.push(cur);
    const columns = [];
    for (const part of parts) {
      const m = part.trim().match(/^(?:\[([^\]]+)\]|"([^"]+)"|`([^`]+)`|([A-Za-z_][A-Za-z0-9_]*))/);
      if (!m) continue;
      const name = m[1] || m[2] || m[3] || m[4];
      if (/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT|KEY)$/i.test(name)) continue;
      columns.push(name);
    }
    return columns;
  }

  // ---------- metadata (schema / measures / relationships) ----------
  function readMetadata(abf) {
    const db = new SqliteDb(abf.getFile('metadata.sqlitedb'));
    const byId = rows => new Map(rows.map(r => [r.ID, r]));
    const tables = byId(db.rows('Table'));
    const columnStorages = byId(db.rows('ColumnStorage'));
    const dictionaryStorages = byId(db.rows('DictionaryStorage'));
    const storageFiles = byId(db.rows('StorageFile'));
    const partitionStorages = byId(db.rows('PartitionStorage'));
    const attrHierarchies = db.rows('AttributeHierarchy');
    const attrHierarchyStorages = byId(db.rows('AttributeHierarchyStorage'));
    const ahByColumn = new Map(attrHierarchies.map(r => [r.ColumnID, r]));
    const partitionsByColumnStorage = new Map();
    for (const cps of db.rows('ColumnPartitionStorage')) {
      if (!partitionsByColumnStorage.has(cps.ColumnStorageID)) partitionsByColumnStorage.set(cps.ColumnStorageID, []);
      partitionsByColumnStorage.get(cps.ColumnStorageID).push(cps);
    }
    const typeField = db.hasColumn('Column', 'Type') ? 'Type' : 'BindingType';
    const hasInferredType = db.hasColumn('Column', 'InferredDataType');

    const schema = [];
    for (const col of db.rows('Column')) {
      if (![1, 2, 4].includes(col[typeField])) continue; // data/calculated/calc-table; 3=rownumber
      const table = tables.get(col.TableID);
      const cs = columnStorages.get(col.ColumnStorageID);
      const ah = ahByColumn.get(col.ID);
      if (!table || !cs || !ah) continue;
      const ahs = attrHierarchyStorages.get(ah.AttributeHierarchyStorageID);
      const ds = cs.DictionaryStorageID != null ? dictionaryStorages.get(cs.DictionaryStorageID) : null;
      const fileName = id => (id != null && storageFiles.get(id) ? storageFiles.get(id).FileName : null);
      const idfs = (partitionsByColumnStorage.get(cs.ID) || [])
        .map(cps => ({
          idf: fileName(cps.StorageFileID),
          pos: partitionStorages.get(cps.PartitionStorageID)
            ? partitionStorages.get(cps.PartitionStorageID).StoragePosition : 0,
        }))
        .filter(x => x.idf)
        .sort((a, b) => a.pos - b.pos)
        .map(x => x.idf);
      if (!idfs.length) continue;
      schema.push({
        tableName: table.Name,
        columnName: col.ExplicitName != null ? col.ExplicitName : col.InferredName,
        dictionary: ds ? fileName(ds.StorageFileID) : null,
        hidx: ahs ? fileName(ahs.StorageFileID) : null,
        idfs,
        cardinality: cs.Statistics_DistinctStates,
        dataType: hasInferredType && col.ExplicitDataType === 1 ? col.InferredDataType : col.ExplicitDataType,
        baseId: ds ? ds.BaseId : null,
        magnitude: ds ? ds.Magnitude : null,
        columnPosition: cs.StoragePosition,
      });
    }
    schema.sort((a, b) =>
      a.tableName < b.tableName ? -1 : a.tableName > b.tableName ? 1
        : a.columnPosition - b.columnPosition);

    const measures = db.rows('Measure').map(m => ({
      table: tables.get(m.TableID) ? tables.get(m.TableID).Name : '',
      name: m.Name,
      expression: m.Expression,
    }));

    const relField = modern => db.hasColumn('Relationship', 'FromColumnID')
      ? modern
      : modern.replace(/^(From|To)/, '$1End');
    const columnsById = byId(db.rows('Column'));
    const relationships = [];
    for (const rel of db.rows('Relationship')) {
      const fromTable = tables.get(rel[relField('FromTableID')]);
      const toTable = tables.get(rel[relField('ToTableID')]);
      if (!fromTable || !toTable) continue;
      if ((fromTable.SystemFlags & 1) || (toTable.SystemFlags & 1)) continue;
      const fc = columnsById.get(rel[relField('FromColumnID')]);
      const tc = columnsById.get(rel[relField('ToColumnID')]);
      relationships.push({
        fromTable: fromTable.Name,
        fromColumn: fc ? (fc.ExplicitName != null ? fc.ExplicitName : fc.InferredName) : null,
        toTable: toTable.Name,
        toColumn: tc ? (tc.ExplicitName != null ? tc.ExplicitName : tc.InferredName) : null,
        active: !!rel.IsActive,
      });
    }
    return { schema, measures, relationships };
  }

  // ---------- VertiPaq column data ----------
  const NULL_DATA_ID = 2;
  const FIRST_DATA_ID = 3;

  function bitWidthFromClass(cls) {
    if (cls >= 703031 && cls <= 703040) return cls - 703030;
    return { 703042: 12, 703046: 16, 703051: 21, 703062: 32 }[cls] || 0;
  }
  function parseIdfmeta(bytes) {
    let p = 0;
    const tag = n => { const t = utf8.decode(bytes.subarray(p, p + n)); p += n; return t; };
    const u8 = () => bytes[p++];
    const u32 = () => { const v = u32le(bytes, p); p += 4; return v; };
    const u64 = () => { const v = u64leNum(bytes, p); p += 8; return v; };
    function segment(isSub) {
      tag(6); // <1:CS\0
      const seg = { records: u64(), baseId: u64(), hasSubsegment: 0, subsegment: null };
      if (!isSub) {
        seg.compressionClass = u32();
        seg.subCompressionClass = u32();
        if (seg.compressionClass === 703066) { u64(); u64(); u64(); u8(); } // RLE facet
        seg.firstRunValue = u32();
        tag(6); // <1:SS\0
        seg.distinctStates = u64();
        seg.minDataId = u32();
        seg.maxDataId = u32();
        u32(); // original min
        u64(); // rle sort order (i64)
        seg.rowCount = u64();
        seg.hasNulls = u8();
        u64(); u64(); // rle runs, others rle runs
        tag(6); // SS:1>\0
        seg.bitWidth = seg.compressionClass === 703066
          ? bitWidthFromClass(seg.subCompressionClass)
          : bitWidthFromClass(seg.compressionClass);
      }
      seg.hasSubsegment = u8();
      if (seg.hasSubsegment) seg.subsegment = segment(true);
      tag(6); // CS:1>\0
      return seg;
    }
    tag(6); // <1:CP\0
    const count = u64();
    const segments = [];
    for (let i = 0; i < count; i++) {
      const seg = segment(false);
      segments.push({
        minDataId: seg.minDataId,
        hasNulls: !!seg.hasNulls,
        countBitPacked: seg.subsegment ? seg.subsegment.records : 0,
        bitWidth: seg.bitWidth || 0,
        records: seg.records,
      });
    }
    return segments;
  }

  function parseIdf(bytes, segmentCount) {
    const segments = [];
    let p = 0;
    for (let s = 0; s < segmentCount; s++) {
      if (p + 8 > bytes.length) { segments.push({ entries: [], subSegment: new Uint8Array(0) }); continue; }
      const primarySize = u64leNum(bytes, p); p += 8;
      const entries = [];
      for (let i = 0; i < primarySize; i++) {
        entries.push({ dataValue: u32le(bytes, p), repeatValue: u32le(bytes, p + 4) });
        p += 8;
      }
      const subSize = u64leNum(bytes, p); p += 8;
      const subSegment = bytes.subarray(p, p + subSize * 8);
      p += subSize * 8;
      segments.push({ entries, subSegment });
    }
    return segments;
  }

  function decodeSegmentIds(segment, meta, base) {
    const cap = meta.records || 0;
    // RLE repeats, capped at the declared record count (trailing slots may
    // hold stale values in some writers).
    const counts = [];
    let total = 0;
    for (const entry of segment.entries) {
      let n = entry.repeatValue;
      if (cap && total >= cap) n = 0;
      else if (cap && total + n > cap) n = cap - total;
      counts.push(n); total += n;
    }
    const ids = new Float64Array(total);
    // bit-packed values
    let bitPacked = null;
    const entries = meta.countBitPacked;
    if (entries > 0 && meta.bitWidth > 0) {
      bitPacked = new Float64Array(entries);
      const words = segment.subSegment;
      if (words.length === 8 && u32le(words, 0) === 0 && u32le(words, 4) === 0) {
        bitPacked.fill(base);
      } else {
        const perWord = Math.floor(64 / meta.bitWidth);
        const mask = meta.bitWidth >= 32 ? 0xffffffff : (1 << meta.bitWidth) - 1;
        let idx = 0;
        for (let w = 0; w + 8 <= words.length && idx < entries; w += 8) {
          const lo = u32le(words, w), hi = u32le(words, w + 4);
          for (let j = 0; j < perWord && idx < entries; j++) {
            const shift = j * meta.bitWidth;
            let v;
            if (shift + meta.bitWidth <= 32) v = (lo >>> shift) & mask;
            else if (shift >= 32) v = (hi >>> (shift - 32)) & mask;
            else v = ((lo >>> shift) | (hi << (32 - shift))) & mask;
            bitPacked[idx++] = v + base;
          }
        }
        while (idx < entries) bitPacked[idx++] = base;
      }
    }
    let pos = 0, bitOffset = 0;
    segment.entries.forEach((entry, i) => {
      const n = counts[i];
      if (!n) return;
      if (entry.dataValue + bitOffset === 0xffffffff) {
        if (!bitPacked) throw new PbixError('bit-packed segment without sub-segment data');
        ids.set(bitPacked.subarray(bitOffset, bitOffset + n), pos);
        bitOffset += n;
      } else {
        ids.fill(entry.dataValue, pos, pos + n);
      }
      pos += n;
    });
    return ids;
  }

  // Dictionary (.dictionary): type 0=long, 1=real, 2=string.
  function readDictionary(bytes) {
    let p = 0;
    const type = i32le(bytes, p); p += 4;
    p += 24; // hash information (6 x i32)
    if (type === 0 || type === 1) {
      const count = u64leNum(bytes, p); p += 8;
      const elementSize = u32le(bytes, p); p += 4;
      const values = new Array(count);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let i = 0; i < count; i++) {
        if (elementSize === 4) { values[i] = view.getInt32(p, true); p += 4; }
        else if (type === 1) { values[i] = view.getFloat64(p, true); p += 8; }
        else { values[i] = Number(view.getBigInt64(p, true)); p += 8; }
      }
      return values;
    }
    if (type !== 2) throw new PbixError('unknown dictionary type ' + type);
    const storeStringCount = u64leNum(bytes, p); p += 8;
    p += 1; // fStoreCompressed
    p += 8; // longest string
    const pageCount = u64leNum(bytes, p); p += 8;
    void storeStringCount;
    const pages = [];
    for (let i = 0; i < pageCount; i++) {
      p += 8; // page mask
      p += 1; // contains nulls
      p += 8; // start index
      const stringCount = u64leNum(bytes, p); p += 8;
      const compressed = bytes[p++];
      p += 4; // begin mark DD CC BB AA
      let page;
      if (!compressed) {
        p += 8; // remaining store available
        const usedChars = u64leNum(bytes, p); p += 8;
        const allocSize = u64leNum(bytes, p); p += 8;
        const text = decodeUtf16(bytes.subarray(p, p + usedChars * 2));
        p += allocSize;
        page = { compressed: false, strings: text.split('\0').slice(0, -1) };
      } else {
        const totalBits = u32le(bytes, p); p += 4;
        const charsetType = u32le(bytes, p); p += 4;
        const bufferLen = u64leNum(bytes, p); p += 8;
        let charsetByte = 0;
        if (charsetType === 0x000aba91) charsetByte = bytes[p++];
        p += 4; // uiDecodeBits
        const encodeArray = bytes.subarray(p, p + 128); p += 128;
        p += 8; // ui64 buffer size
        const buffer = bytes.subarray(p, p + bufferLen); p += bufferLen;
        page = { compressed: true, totalBits, charsetType, charsetByte, encodeArray, buffer, stringCount };
      }
      p += 4; // end mark CD AB CD AB
      pages.push(page);
    }
    const handleCount = u64leNum(bytes, p); p += 8;
    p += 4; // element size (8)
    const offsetsByPage = pages.map(() => []);
    for (let i = 0; i < handleCount; i++) {
      const offset = u32le(bytes, p), pageId = u32le(bytes, p + 4);
      p += 8;
      if (offsetsByPage[pageId]) offsetsByPage[pageId].push(offset);
    }
    const values = [];
    pages.forEach((page, pageId) => {
      if (!page.compressed) {
        for (const s of page.strings) values.push(s);
        return;
      }
      const offsets = offsetsByPage[pageId];
      if (!offsets.length) return;
      for (const s of decodeXmHuffmanPage(page, offsets)) values.push(s);
    });
    return values;
  }

  // XM Huffman string page: nibble-packed canonical code lengths for 256
  // symbols; stream is byte-pair swapped and read MSB-first; each string
  // runs from its bit offset to the next string's offset (or totalBits).
  function decodeXmHuffmanPage(page, offsets) {
    const lengths = new Uint8Array(256);
    for (let i = 0; i < 128; i++) {
      lengths[2 * i] = page.encodeArray[i] & 15;
      lengths[2 * i + 1] = page.encodeArray[i] >> 4;
    }
    const huff = new CanonicalHuffman(lengths);
    const swapped = new Uint8Array(page.buffer.length);
    for (let i = 0; i + 1 < page.buffer.length; i += 2) {
      swapped[i] = page.buffer[i + 1]; swapped[i + 1] = page.buffer[i];
    }
    if (page.buffer.length & 1) swapped[page.buffer.length - 1] = page.buffer[page.buffer.length - 1];
    const bitAt = pos => (swapped[pos >> 3] >> (7 - (pos & 7))) & 1;
    const out = [];
    for (let s = 0; s < offsets.length; s++) {
      const start = offsets[s];
      const end = s + 1 < offsets.length ? offsets[s + 1] : page.totalBits;
      const symbols = [];
      let pos = start, code = 0, len = 0;
      while (pos < end) {
        code = (code << 1) | bitAt(pos++);
        len++;
        const off = code - huff.firstCode[len];
        if (len <= huff.maxLen && off >= 0 && off < huff.count[len]) {
          symbols.push(huff.sorted[huff.firstIndex[len] + off]);
          code = 0; len = 0;
        } else if (len > huff.maxLen) {
          throw new PbixError('invalid XM Huffman codeword');
        }
      }
      if (page.charsetType === 0x000aba92) {
        // general: decoded bytes are UTF-16LE
        out.push(decodeUtf16(Uint8Array.from(symbols)));
      } else if (page.charsetByte === 0) {
        out.push(symbols.map(c => String.fromCharCode(c)).join(''));
      } else {
        // single charset: CharacterSetUsed is the UTF-16 high byte
        out.push(symbols.map(c => String.fromCharCode(c | (page.charsetByte << 8))).join(''));
      }
    }
    return out;
  }

  function formatDate(days) {
    // VertiPaq dates: days since 1899-12-30, fraction is time of day.
    const ms = Math.round(days * 86400000);
    const d = new Date(Date.UTC(1899, 11, 30) + ms);
    if (isNaN(d.getTime())) return null;
    const pad = (n, w) => String(n).padStart(w, '0');
    const date = pad(d.getUTCFullYear(), 4) + '-' + pad(d.getUTCMonth() + 1, 2) + '-' + pad(d.getUTCDate(), 2);
    if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0) {
      return date;
    }
    let time = pad(d.getUTCHours(), 2) + ':' + pad(d.getUTCMinutes(), 2) + ':' + pad(d.getUTCSeconds(), 2);
    if (d.getUTCMilliseconds()) time += '.' + pad(d.getUTCMilliseconds(), 3);
    return date + 'T' + time;
  }

  function convertValue(value, dataType) {
    if (value === null || value === undefined) return null;
    switch (dataType) {
      case 9: return typeof value === 'number' ? formatDate(value) : value; // date
      case 10: return typeof value === 'number' ? value / 10000 : value; // currency
      case 11: return typeof value === 'boolean' ? value : value !== 0 && value !== '0' && value !== ''; // boolean
      default: return value;
    }
  }

  function decodeColumn(abf, col) {
    const mode = col.dictionary ? 'dictionary' : col.hidx ? 'hidx' : 'none';
    const dictionary = mode === 'dictionary' ? readDictionary(abf.getFile(col.dictionary)) : null;
    const values = [];
    for (const idf of col.idfs) {
      const metas = parseIdfmeta(abf.getFile(idf + 'meta'));
      if (mode === 'none') {
        for (const meta of metas) for (let i = 0; i < meta.records; i++) values.push(null);
        continue;
      }
      const segments = parseIdf(abf.getFile(idf), metas.length);
      metas.forEach((meta, i) => {
        const base = meta.hasNulls ? NULL_DATA_ID : meta.minDataId;
        const ids = decodeSegmentIds(segments[i], meta, base);
        for (let r = 0; r < ids.length; r++) {
          const id = ids[r];
          if (mode === 'dictionary') {
            const idx = id - FIRST_DATA_ID;
            values.push(idx >= 0 && idx < dictionary.length ? dictionary[idx] : null);
          } else if (meta.hasNulls && id === NULL_DATA_ID) {
            values.push(null);
          } else {
            values.push((id + (col.baseId || 0)) / col.magnitude);
          }
        }
      });
    }
    return values.map(v => convertValue(v, col.dataType));
  }

  function decodeDataModel(dataModelBytes) {
    const abf = parseAbf(decompressDataModel(dataModelBytes));
    const { schema, measures, relationships } = readMetadata(abf);
    const tables = {};
    const byTable = new Map();
    for (const col of schema) {
      if (!byTable.has(col.tableName)) byTable.set(col.tableName, []);
      byTable.get(col.tableName).push(col);
    }
    for (const [name, cols] of byTable) {
      const columnValues = cols.map(col => {
        try { return decodeColumn(abf, col); }
        catch (e) { throw new PbixError('decoding ' + name + '[' + col.columnName + ']: ' + e.message); }
      });
      const lengths = new Set(columnValues.map(v => v.length));
      if (lengths.size > 1) {
        throw new PbixError('column length mismatch in table ' + name + ': ' +
          cols.map((c, i) => c.columnName + '=' + columnValues[i].length).join(', '));
      }
      const rowCount = columnValues.length ? columnValues[0].length : 0;
      const rows = new Array(rowCount);
      for (let r = 0; r < rowCount; r++) rows[r] = columnValues.map(v => v[r]);
      tables[name] = { columns: cols.map(c => c.columnName), rows, rowCount };
    }
    return { tables, measures, relationships };
  }

  // ---------- ZIP container ----------
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream !== 'undefined') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (typeof require !== 'undefined') {
      return new Uint8Array(require('zlib').inflateRawSync(bytes));
    }
    throw new PbixError('no deflate decoder available in this environment');
  }
  async function zipEntry(bytes, wanted) {
    // End of central directory
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65536); i--) {
      if (u32le(bytes, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new PbixError('not a ZIP/.pbix file');
    const count = u16le(bytes, eocd + 10);
    let p = u32le(bytes, eocd + 16);
    const entries = new Map();
    for (let i = 0; i < count; i++) {
      if (u32le(bytes, p) !== 0x02014b50) break;
      const method = u16le(bytes, p + 10);
      const compSize = u32le(bytes, p + 20);
      const nameLen = u16le(bytes, p + 28);
      const extraLen = u16le(bytes, p + 30);
      const commentLen = u16le(bytes, p + 32);
      const localOffset = u32le(bytes, p + 42);
      const name = utf8.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      entries.set(name, { method, compSize, localOffset });
      p += 46 + nameLen + extraLen + commentLen;
    }
    for (const name of wanted) {
      const entry = entries.get(name);
      if (!entry) continue;
      const lp = entry.localOffset;
      if (u32le(bytes, lp) !== 0x04034b50) throw new PbixError('bad ZIP local header for ' + name);
      const dataStart = lp + 30 + u16le(bytes, lp + 26) + u16le(bytes, lp + 28);
      const data = bytes.subarray(dataStart, dataStart + entry.compSize);
      if (entry.method === 0) return data.slice();
      if (entry.method === 8) return inflateRaw(data);
      throw new PbixError('unsupported ZIP compression method ' + entry.method);
    }
    return null;
  }

  async function decode(input) {
    let bytes;
    if (input instanceof Uint8Array) bytes = input;
    else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
    else if (typeof Blob !== 'undefined' && input instanceof Blob) bytes = new Uint8Array(await input.arrayBuffer());
    else if (ArrayBuffer.isView(input)) bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    else throw new PbixError('decode() needs an ArrayBuffer, Uint8Array or Blob');
    if (bytes.length >= 4 && u32le(bytes, 0) === 0x04034b50) {
      const dataModel = await zipEntry(bytes, ['DataModel', 'xl/model/item.data']);
      if (!dataModel) {
        throw new PbixError('no embedded DataModel in this .pbix (thin/live-connection report?)');
      }
      return decodeDataModel(dataModel);
    }
    return decodeDataModel(bytes); // raw DataModel / .abf stream
  }

  return {
    decode,
    decodeDataModel,
    decompressDataModel,
    parseAbf,
    Xpress9Session,
    PbixError,
    _internals: { CanonicalHuffman, BitReaderLSB, readXpress9LengthTable, SqliteDb, parseIdfmeta, readDictionary, decompressXpress8Chunked },
  };
});
