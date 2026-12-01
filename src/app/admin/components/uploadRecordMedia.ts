const uploadBatchSize = 3;
const imageSizeLimit = 1.9 * 1024 * 1024;

export async function uploadRecordMedia(files: File[], directory: 'fitness' | 'travel', uploaded: WeakMap<File, string>) {
  const urls: string[] = [];

  for (let offset = 0; offset < files.length; offset += uploadBatchSize) {
    const batch = await Promise.allSettled(files.slice(offset, offset + uploadBatchSize).map(async file => {
      const previousUrl = uploaded.get(file);
      if (previousUrl) return previousUrl;

      let source = file;
      if (file.type.startsWith('image/') && file.size > imageSizeLimit) {
        const { default: imageCompression } = await import('browser-image-compression');
        const compressed = await imageCompression(file, {
          maxSizeMB: 1.9,
          maxWidthOrHeight: 2048,
          useWebWorker: true,
          fileType: file.type,
        });
        source = new File([compressed], file.name, { type: compressed.type });
      }

      const form = new FormData();
      form.append('file', source);
      form.append('directory', directory);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.url !== 'string' || !data.url) {
        throw new Error(`上传「${file.name}」失败，${data?.error || response.status}`);
      }

      uploaded.set(file, data.url);
      return data.url;
    }));

    for (const result of batch) {
      if (result.status === 'rejected') throw result.reason;
      urls.push(result.value);
    }
  }

  return urls;
}
