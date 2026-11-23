import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import { mobileAtmosphereEvidence } from '../design/mobileAtmosphereEvidence.ts';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const escapeAttribute = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;');

function parseArgs(args) {
  const values = {};
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index];
    const value = args[index + 1];
    if (!name?.startsWith('--') || !value) throw new Error(`Invalid argument: ${name ?? ''}`);
    values[name.slice(2)] = value;
  }
  return values;
}

export async function prepareMobileDecorations({ designSource, output, provenance }) {
  const evidencePath = fileURLToPath(new URL('../design/mobileAtmosphereEvidence.ts', import.meta.url));
  const evidenceBytes = await readFile(evidencePath);
  const sourceHash = sha256(evidenceBytes);
  let designSourceHash = null;
  if (designSource) {
    const kiwiPath = join(resolve(designSource), 'design-data/document.kiwi.json');
    designSourceHash = sha256(await readFile(kiwiPath));
  }

  const source = mobileAtmosphereEvidence;
  const origin = source.atmosphere;
  const blur = source.effects.find((effect) => effect.rawType === 'FOREGROUND_BLUR');
  if (!blur || source.geometry.length === 0) throw new Error('Atmosphere evidence is incomplete');
  const paths = source.geometry.map((layer) =>
    `<path d="${escapeAttribute(layer.path)}" fill="${escapeAttribute(layer.fill)}" fill-rule="${layer.fillRule ?? 'nonzero'}" opacity="${layer.opacity}" transform="${escapeAttribute(layer.transform ?? '')}"/>`,
  ).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="375" height="812" viewBox="0 0 375 812"><defs><clipPath id="clip"><rect width="${origin.size.x}" height="${origin.size.y}"/></clipPath><filter id="blur" x="-100%" y="-100%" width="300%" height="300%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${blur.radius / 2}"/></filter></defs><g transform="translate(${origin.transform.m02} ${origin.transform.m12})" clip-path="url(#clip)"><g filter="url(#blur)">${paths}</g></g></svg>`;

  const trimmed = sharp(Buffer.from(svg), { density: 216 })
    .toColourspace('srgb')
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 } });
  const { data: trimmedBytes, info: trimInfo } = await trimmed
    .png({ compressionLevel: 9, palette: false })
    .toBuffer({ resolveWithObject: true });
  const padding = 6;
  const { data, info } = await sharp(trimmedBytes)
    .extend({
      top: padding,
      bottom: padding,
      left: padding,
      right: padding,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer({ resolveWithObject: true });

  const scale = 3;
  const logicalSize = { width: info.width / scale, height: info.height / scale };
  const visibleBounds = {
    x: -(trimInfo.trimOffsetLeft ?? 0) / scale - padding / scale,
    y: -(trimInfo.trimOffsetTop ?? 0) / scale - padding / scale,
    ...logicalSize,
  };
  const targetSizes = [1, 2, 3].map((targetScale) => ({
    scale: targetScale,
    width: Math.round(logicalSize.width * targetScale),
    height: Math.round(logicalSize.height * targetScale),
  }));
  const manifest = {
    id: 'atmosphere',
    alpha: true,
    artifactHash: sha256(data),
    colorSpace: 'sRGB',
    designSourceHash,
    excludedLayers: ['brand-mark', 'cat', 'business-content', 'interactive-text'],
    generatedBy: 'frontend/scripts/prepare-mobile-decorations.mjs',
    logicalCanvas: { width: 375, height: 812 },
    logicalSize,
    pixelSize: { width: info.width, height: info.height },
    scale,
    source: relative(resolve('frontend'), evidencePath).replaceAll('\\', '/'),
    sourceHash,
    sourceNodeIds: [origin.sourceNodeId, ...source.geometry.map((layer) => layer.sourceNodeId)].sort(),
    targets: targetSizes,
    visibleBounds,
  };

  await mkdir(dirname(output), { recursive: true });
  await mkdir(dirname(provenance), { recursive: true });
  await writeFile(output, data);
  await writeFile(provenance, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const output = args.output;
  const provenance = args.provenance;
  if (!output || !provenance) throw new Error('--output and --provenance are required');
  const manifest = await prepareMobileDecorations({
    designSource: args['design-source'],
    output: resolve(output),
    provenance: resolve(provenance),
  });
  process.stdout.write(`${JSON.stringify(manifest)}\n`);
}
