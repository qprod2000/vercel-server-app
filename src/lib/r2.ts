// Konfigurasi R2 bersama (S3 API lewat aws4fetch).
//
// Env: R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.

import { AwsClient } from 'aws4fetch';

export type R2 = { endpoint: string; bucket: string; client: AwsClient };

const env = (k: string) => (process.env[k] ?? '').trim();

export function r2Config(): R2 | 'not_configured' | 'invalid_endpoint' {
  // Terima juga endpoint tanpa "https://" dan buang nama bucket bila ikut tersalin.
  let endpoint = env('R2_ENDPOINT').replace(/\/+$/, '');
  if (endpoint && !/^https?:\/\//i.test(endpoint)) endpoint = `https://${endpoint}`;
  const bucket = env('R2_BUCKET');
  const accessKeyId = env('R2_ACCESS_KEY_ID');
  const secretAccessKey = env('R2_SECRET_ACCESS_KEY');
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return 'not_configured';
  try {
    endpoint = new URL(endpoint).origin;
  } catch {
    console.error('R2_ENDPOINT bukan URL yang valid (contoh: https://<account-id>.r2.cloudflarestorage.com)');
    return 'invalid_endpoint';
  }
  return { endpoint, bucket, client: new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' }) };
}

export async function r2ErrorCode(res: Response): Promise<string> {
  return (await res.text()).match(/<Code>([^<]+)<\/Code>/)?.[1] ?? '';
}
