// Menyalin ekspor statis Claw3D ke hasil build halaman muka: /masuk/claw3d.
import { cpSync, rmSync } from 'node:fs';

const target = 'dist/masuk/claw3d';
rmSync(target, { recursive: true, force: true });
cpSync('claw3d/out', target, { recursive: true });
