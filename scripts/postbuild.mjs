// Next 16 static export writes route-segment prefetch payloads as nested folders
// (e.g. out/about/__next.!KHNpdGUp/about/__PAGE__.txt) while the client requests the
// flat dotted name (out/about/__next.!KHNpdGUp.about.__PAGE__.txt). Plain static hosts
// would answer those prefetches with 404, so write the flat copies next to the folders.
import { readdir, copyFile, stat } from "node:fs/promises";
import path from "node:path";

const OUT = path.resolve("out");
let copied = 0;

async function walkSegments(dir, flatPrefix, parentDir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const flat = `${flatPrefix}.${entry.name}`;
    if (entry.isDirectory()) await walkSegments(full, flat, parentDir);
    else {
      await copyFile(full, path.join(parentDir, flat));
      copied++;
    }
  }
}

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith("__next.")) await walkSegments(full, entry.name, dir);
    else if (entry.name !== "_next" && entry.name !== "images") await walk(full);
  }
}

await stat(OUT);
await walk(OUT);
console.log(`postbuild: wrote ${copied} flat prefetch payloads`);
