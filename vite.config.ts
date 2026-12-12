import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, type Plugin} from 'vite';

/**
 * Active sprite sheet assets referenced by the runtime client under `public/assets/aistudio/`.
 * Unreferenced archival dumps in `dist/assets/aistudio/` are pruned during production builds
 * to cut bundle footprint and deployment transfer times without touching `public/` sources.
 */
const ACTIVE_AISTUDIO_SPRITES = new Set<string>([
  // 6-frame Dragon Bone Wings HD sprite sheet (src/game/playerSpriteHD.ts)
  'file_000000004b548246aa191527fbd08976_acc22d5c.png',
  // 5-frame Angel, Devil & Legendary Stellar Wings HD sprite sheets (src/game/playerSpriteHD.ts)
  'file_00000000904c8246942f849980a90b5a_35e504cc.png',
  'file_0000000006648246be1aba4f12c834a7_d3f5eff8.png',
  'file_0000000091648246a7437da3078d29c7_2becede5.png',
  // Enhanced Matteragen Engine Generators (Tiers I-V) & ATM Machine sprites (src/game/generatorSprites.ts)
  'file_0000000023548246b00196405cbfb4d8_a81b9c5d.png',
  'file_0000000092b48246bf067eea7acaa740_66986d08.png',
  'file_00000000267482469268df06c680f569_4bd334a0.png',
  'file_0000000011e882468f4aa619c55b8120_4cbb7d14.png',
  'file_0000000079cc82468dab7e1874c2475b_8fde7b4a.png',
  'file_00000000c3888246b7f7a2536e8e7853_7cdc51c7.png',
  // DigiBits currency emblem (src/components/DigiBitsIcon.tsx)
  'file_000000007cac8246a758fd2b7857df24_56dec2a9.png',
]);

function collectReferencedAiStudioSprites(srcDir: string): Set<string> {
  const referenced = new Set<string>(ACTIVE_AISTUDIO_SPRITES);
  const re = /\/assets\/aistudio\/([A-Za-z0-9._-]+)/g;
  for (const filePath of walkFiles(srcDir)) {
    if (!/\.(ts|tsx|js|jsx|css|html)$/i.test(filePath)) continue;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const match of content.matchAll(re)) {
        if (match[1]) referenced.add(match[1]);
      }
    } catch {
      // Ignore unreadable files
    }
  }
  return referenced;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_KEEP_CHUNKS = new Set(['IHDR', 'PLTE', 'tRNS', 'sRGB', 'IDAT', 'IEND']);

// Precomputed IEEE 802.3 CRC-32 lookup table for lossless PNG chunk repacking
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildPngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Lossless PNG sprite sheet minifier:
 * 1. Strips non-essential ancillary metadata chunks (tEXt, iTXt, zTXt, eXIf, tIME, pHYs, etc.)
 * 2. Concatenates fragmented IDAT chunks and re-deflates at max zlib compression (level 9)
 * 3. Returns the smaller of the original or optimized buffer so dimensions & pixels stay 100% lossless.
 */
function minifyPngBuffer(input: Buffer): Buffer {
  if (input.length < 24 || !input.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return input;
  }
  try {
    const keptBeforeIdat: Buffer[] = [];
    const idatParts: Buffer[] = [];
    let hasIend = false;
    let offset = 8;

    while (offset + 12 <= input.length) {
      const len = input.readUInt32BE(offset);
      const type = input.toString('ascii', offset + 4, offset + 8);
      const dataStart = offset + 8;
      const dataEnd = dataStart + len;
      if (dataEnd + 4 > input.length) return input;

      if (PNG_KEEP_CHUNKS.has(type)) {
        const data = input.subarray(dataStart, dataEnd);
        if (type === 'IDAT') {
          idatParts.push(data);
        } else if (type === 'IEND') {
          hasIend = true;
          break;
        } else {
          keptBeforeIdat.push(buildPngChunk(type, data));
        }
      }
      offset = dataEnd + 4;
    }

    if (!hasIend || idatParts.length === 0) return input;

    const rawIdat = Buffer.concat(idatParts);
    let optimizedIdat = rawIdat;
    try {
      const inflated = zlib.inflateSync(rawIdat);
      const recompressed = zlib.deflateSync(inflated, {level: 9});
      if (recompressed.length < rawIdat.length) {
        optimizedIdat = recompressed;
      }
    } catch {
      // Preserve original IDAT bytes if stream uses custom zlib flags
    }

    const output = Buffer.concat([
      PNG_SIGNATURE,
      ...keptBeforeIdat,
      buildPngChunk('IDAT', optimizedIdat),
      buildPngChunk('IEND', Buffer.alloc(0)),
    ]);

    return output.length < input.length ? output : input;
  } catch {
    return input;
  }
}

function minifySvgContent(svg: string): string {
  return svg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function attachSpriteCacheMiddleware(
  middlewares: {use: (handler: (req: any, res: any, next: () => void) => void) => void},
  rootDir: string,
  cacheControl: string
) {
  middlewares.use((req, res, next) => {
    const rawUrl = typeof req.url === 'string' ? req.url : '';
    const pathname = rawUrl.split('?')[0];
    if (
      !pathname.startsWith('/assets/') ||
      !/\.(png|svg|webp|jpg|jpeg|json)$/i.test(pathname)
    ) {
      next();
      return;
    }

    const absPath = path.resolve(rootDir, pathname.replace(/^\/+/, ''));
    if (!absPath.startsWith(rootDir) || !fs.existsSync(absPath)) {
      next();
      return;
    }

    try {
      const stat = fs.statSync(absPath);
      if (!stat.isFile()) {
        next();
        return;
      }
      const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', cacheControl);
      res.setHeader('Vary', 'Accept-Encoding');

      if (req.headers['if-none-match'] === etag) {
        res.statusCode = 304;
        res.end();
        return;
      }
    } catch {
      // Fall through to Vite static serving on transient FS error
    }
    next();
  });
}

/**
 * Structured Sprite Sheet Minification & Multi-Tier Caching Plugin:
 * - Dev/Preview: Adds strong ETag + 304 + Cache-Control headers for `/assets/` sprite sheets.
 * - Build: Prunes unreferenced archival files from `dist/assets/aistudio/`, losslessly minifies
 *   PNG sprite sheets (cached by SHA-256 in `node_modules/.vite/sprite-opt-cache` so repeat builds
 *   are instantaneous) and SVG sprites, and emits `dist/assets/sprite-manifest.json`.
 */
function spriteSheetOptimizeAndCachePlugin(): Plugin {
  const projectRoot = path.resolve(import.meta.dirname, '.');
  const distAssetsDir = path.resolve(projectRoot, 'dist/assets');
  const publicDir = path.resolve(projectRoot, 'public');
  const spriteOptCacheDir = path.resolve(projectRoot, 'node_modules/.vite/sprite-opt-cache');

  return {
    name: 'alteria-sprite-asset-pipeline',
    configureServer(server) {
      attachSpriteCacheMiddleware(
        server.middlewares,
        publicDir,
        'public, max-age=86400, stale-while-revalidate=604800'
      );
    },
    configurePreviewServer(server) {
      attachSpriteCacheMiddleware(
        server.middlewares,
        path.resolve(projectRoot, 'dist'),
        'public, max-age=31536000, immutable'
      );
    },
    closeBundle() {
      if (!fs.existsSync(distAssetsDir)) return;
      fs.mkdirSync(spriteOptCacheDir, {recursive: true});

      // 1. Prune unreferenced archival dumps in dist/assets/aistudio/ (keeps all active runtime sprites)
      const activeSprites = collectReferencedAiStudioSprites(path.resolve(projectRoot, 'src'));
      const distAiStudioDir = path.join(distAssetsDir, 'aistudio');
      let prunedArchivalFiles = 0;
      let prunedArchivalBytes = 0;
      if (fs.existsSync(distAiStudioDir)) {
        for (const entry of fs.readdirSync(distAiStudioDir)) {
          if (!activeSprites.has(entry)) {
            const target = path.join(distAiStudioDir, entry);
            const stat = fs.statSync(target);
            if (stat.isFile()) {
              prunedArchivalBytes += stat.size;
              prunedArchivalFiles += 1;
              fs.unlinkSync(target);
            }
          }
        }
      }

      // 2. Losslessly minify remaining PNG & SVG sprite assets with persistent SHA-256 disk caching
      const entries: Record<
        string,
        {
          url: string;
          versionedUrl: string;
          hash: string;
          originalBytes: number;
          minifiedBytes: number;
          cacheControl: string;
        }
      > = {};

      let totalOriginalBytes = 0;
      let totalMinifiedBytes = 0;

      for (const filePath of walkFiles(distAssetsDir)) {
        const ext = path.extname(filePath).toLowerCase();
        if (ext !== '.png' && ext !== '.svg') continue;

        const relFromDist = path
          .relative(path.resolve(projectRoot, 'dist'), filePath)
          .split(path.sep)
          .join('/');
        const publicUrl = `/${relFromDist}`;
        const rawBuf = fs.readFileSync(filePath);
        const origBytes = rawBuf.length;
        const srcHash = crypto.createHash('sha256').update(rawBuf).digest('hex');

        let finalBuf: Buffer = rawBuf;
        if (ext === '.png') {
          const cachedPath = path.join(spriteOptCacheDir, `${srcHash}.png`);
          if (fs.existsSync(cachedPath)) {
            finalBuf = fs.readFileSync(cachedPath);
          } else {
            finalBuf = minifyPngBuffer(rawBuf);
            fs.writeFileSync(cachedPath, finalBuf);
          }
          if (finalBuf.length < origBytes) {
            fs.writeFileSync(filePath, finalBuf);
          }
        } else if (ext === '.svg') {
          const minifiedSvg = minifySvgContent(rawBuf.toString('utf8'));
          const minBuf = Buffer.from(minifiedSvg, 'utf8');
          if (minBuf.length < origBytes) {
            finalBuf = minBuf;
            fs.writeFileSync(filePath, finalBuf);
          }
        }

        const outHash = crypto
          .createHash('sha256')
          .update(finalBuf)
          .digest('hex')
          .slice(0, 12);

        totalOriginalBytes += origBytes;
        totalMinifiedBytes += finalBuf.length;

        entries[publicUrl] = {
          url: publicUrl,
          versionedUrl: `${publicUrl}?v=${outHash}`,
          hash: outHash,
          originalBytes: origBytes,
          minifiedBytes: finalBuf.length,
          cacheControl: 'public, max-age=31536000, immutable',
        };
      }

      // 3. Emit deterministic content-hashed sprite manifest for immutable cache busting
      const manifest = {
        generatedAt: new Date().toISOString(),
        summary: {
          spriteCount: Object.keys(entries).length,
          totalOriginalBytes,
          totalMinifiedBytes,
          savedSpriteBytes: Math.max(0, totalOriginalBytes - totalMinifiedBytes),
          prunedArchivalFiles,
          prunedArchivalBytes,
        },
        sprites: entries,
      };
      fs.writeFileSync(
        path.join(distAssetsDir, 'sprite-manifest.json'),
        JSON.stringify(manifest, null, 2)
      );
    },
  };
}

export default defineConfig(() => {
  return {
    cacheDir: 'node_modules/.vite',
    plugins: [react(), tailwindcss(), spriteSheetOptimizeAndCachePlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: {
      entries: ['index.html'],
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
      ],
    },
    build: {
      target: 'es2022',
      cssMinify: true,
      sourcemap: false,
      reportCompressedSize: false,
      // Keep tiny <=4KB icons inline; emit larger HD sprite sheets as externally cached immutable files
      assetsInlineLimit: 4096,
      rollupOptions: {
        output: {
          chunkFileNames: 'assets/chunks/[name]-[hash].js',
          assetFileNames(assetInfo) {
            const name = assetInfo.names?.[0] ?? assetInfo.name ?? '';
            if (/\.(png|webp|svg|jpg|jpeg|gif)$/i.test(name)) {
              return 'assets/sprites/[name]-[hash][extname]';
            }
            return 'assets/[name]-[hash][extname]';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
