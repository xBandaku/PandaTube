'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    CRC_TABLE[i] = c >>> 0;
}

function crc32(buffer) {
    let crc = 0xffffffff;
    for (let i = 0; i < buffer.length; i++) {
        crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

const ZIP_FILE_MODE = 0o100644;
const ZIP_VERSION_MADE_BY = (3 << 8) | 20;

function compareNames(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
}

function dosDateTime(date) {
    const year = Math.max(date.getUTCFullYear(), 1980);
    const dosTime = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | Math.floor(date.getUTCSeconds() / 2);
    const dosDate = ((year - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate();
    return { dosTime, dosDate };
}

function walkFiles(dir, prefix = '') {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareNames(a.name, b.name));
    const files = [];
    for (const entry of entries) {
        const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...walkFiles(full, relative));
        } else if (entry.isFile()) {
            files.push({ relative: relative.replaceAll('\\', '/'), full });
        }
    }
    return files;
}

function zipDirectory(sourceDir, zipPath, options = {}) {
    const files = walkFiles(sourceDir);
    const chunks = [];
    const centrals = [];
    let offset = 0;
    const stamp = dosDateTime(options.mtime instanceof Date ? options.mtime : new Date(0));
    const externalAttrs = (ZIP_FILE_MODE * 0x10000) >>> 0;

    for (const file of files) {
        const data = fs.readFileSync(file.full);
        const compressed = zlib.deflateRawSync(data);
        const name = Buffer.from(file.relative, 'utf8');
        const crc = crc32(data);
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0, 6);
        local.writeUInt16LE(8, 8);
        local.writeUInt16LE(stamp.dosTime, 10);
        local.writeUInt16LE(stamp.dosDate, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(compressed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(name.length, 26);
        local.writeUInt16LE(0, 28);

        chunks.push(local, name, compressed);

        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(ZIP_VERSION_MADE_BY, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt16LE(stamp.dosTime, 12);
        central.writeUInt16LE(stamp.dosDate, 14);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(compressed.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(name.length, 28);
        central.writeUInt16LE(0, 30);
        central.writeUInt16LE(0, 32);
        central.writeUInt16LE(0, 34);
        central.writeUInt16LE(0, 36);
        central.writeUInt32LE(externalAttrs, 38);
        central.writeUInt32LE(offset, 42);
        centrals.push(Buffer.concat([central, name]));

        offset += local.length + name.length + compressed.length;
    }

    const centralDir = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(centralDir.length, 12);
    end.writeUInt32LE(offset, 16);
    end.writeUInt16LE(0, 20);

    fs.mkdirSync(path.dirname(zipPath), { recursive: true });
    fs.writeFileSync(zipPath, Buffer.concat([...chunks, centralDir, end]));
    return files.map((file) => file.relative);
}

function listZipEntries(zipPath) {
    const buffer = fs.readFileSync(zipPath);
    const entries = [];
    let offset = 0;
    while (offset + 4 <= buffer.length) {
        const signature = buffer.readUInt32LE(offset);
        if (signature !== 0x04034b50) break;
        const method = buffer.readUInt16LE(offset + 8);
        const compressedSize = buffer.readUInt32LE(offset + 18);
        const nameLength = buffer.readUInt16LE(offset + 26);
        const extraLength = buffer.readUInt16LE(offset + 28);
        const name = buffer.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
        const dataStart = offset + 30 + nameLength + extraLength;
        const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
        const data = method === 8 ? zlib.inflateRawSync(compressed) : compressed;
        entries.push({ name, data });
        offset = dataStart + compressedSize;
    }
    return entries;
}

module.exports = {
    zipDirectory,
    listZipEntries
};
