export const IMAGE_MODEL = 'sensenova/sensenova-u1.5-lite';
export type ImageSize = '1024x1024' | '1792x1024' | '1024x1792';
export type ImageStatus = 'processing' | 'succeeded' | 'failed' | 'blocked';
export interface ImageStatusRequest { user_id: string; session_id: string; turn_id: string }
export interface ImageRequest extends ImageStatusRequest { prompt: string; size: ImageSize }
export interface ImageJob {
  success: boolean; job_id: string; turn_id: string; status: ImageStatus; model: string;
  image_url: string | null; error_message?: string | null; created_at: string;
  provider_job_id?: string; updated_at?: string; completed_at?: string | null;
}
export interface ImageTracking {
  state: 'discover' | 'pending' | 'paused';
  startedAt: number;
  // Studio jobs may not be present in the database immediately after submission.
  expectJob: boolean;
  prompt?: string;
  note?: string;
}
export type ImageUpdate = { image?: ImageJob; imageTracking: ImageTracking | undefined };
export type ImageUpdater = (sessionId: string, turnId: string, update: ImageUpdate) => void;
export const IMAGE_STYLES = ['Auto','Photorealistic','Cinematic','Anime','3D render','Illustration','Minimalist','Vintage'] as const;
export type ImageStyle = typeof IMAGE_STYLES[number];
function validateImageJob(value: unknown, turnId: string): ImageJob {
  if (!value || typeof value !== 'object') throw new Error('Empty image job response');
  const job = value as ImageJob;
  if (job.success !== true || typeof job.job_id !== 'string' || job.turn_id !== turnId || job.model !== IMAGE_MODEL || !['processing','succeeded','failed','blocked'].includes(job.status)) throw new Error('Invalid image job response');
  if (job.status === 'succeeded') {
    const url = new URL(job.image_url ?? '');
    if (url.protocol !== 'https:' || url.hostname !== 'cdn.xkiro.com' || url.username || url.password) throw new Error('Invalid image URL');
  }
  return job;
}
async function request(path: string, body: ImageStatusRequest | ImageRequest, signal?: AbortSignal, allowMissing = false): Promise<ImageJob | null> {
  const res = await fetch(`/api/nexus/images/${path}`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal});
  const result = await res.json().catch(() => null);
  if (allowMissing && res.status === 404 && result?.success === false && result?.error === 'Image job not found') return null;
  if (!res.ok) throw new Error(`Image ${path} request failed (${res.status})`);
  return validateImageJob(result, body.turn_id);
}
export async function generateImage(data: ImageRequest, signal?: AbortSignal): Promise<ImageJob> {
  // Never retry the POST automatically; the provider may already have accepted it.
  if (data.size !== '1024x1024') throw new Error('Only square images are verified');
  const job = await request('generate',data,signal);
  if (!job) throw new Error('No job received');
  return job;
}
export function getImageStatus(data: ImageStatusRequest, signal?: AbortSignal) { return request('status',data,signal,true); }
export function isImageJobFinished(status: ImageStatus) { return status !== 'processing'; }
