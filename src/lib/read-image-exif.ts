import { exiftool } from 'exiftool-vendored';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

export async function readImageExif(buffer: Buffer, filename: string) {
    const directory = await mkdtemp(join(tmpdir(), 'photo-exif-'));
    const filePath = join(directory, `photo${extname(filename) || '.jpg'}`);
    try {
        await writeFile(filePath, buffer);
        return await exiftool.read(filePath);
    } finally {
        await rm(directory, { recursive: true, force: true }).catch((error) => {
            console.warn('Failed to clean up EXIF temporary files:', error);
        });
    }
}
