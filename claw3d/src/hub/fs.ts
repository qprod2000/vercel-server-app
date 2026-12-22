// Pengganti node:fs + node:path untuk penyimpanan Claw3D: nama berkas menjadi
// kunci di state.ts. Hanya fungsi yang dipakai store bawaan.
import { hasFile, readFile, writeFile } from "@/hub/state";

export const existsSync = hasFile;
export const readFileSync = (name: string) => readFile(name);
export const writeFileSync = (name: string, json: string) => writeFile(name, json);

const fs = { existsSync, readFileSync, writeFileSync };
export default fs;
