import { useEffect } from 'react';
import { getImageStatus, isImageJobFinished } from '../services/imageService';
import type { ImageTracking, ImageUpdater } from '../services/imageService';
interface Props { userId: string; sessionId: string; turnId: string; tracking: ImageTracking; onUpdate: ImageUpdater }
// Mounted for pending turns in every local chat, not just the visible chat.
export default function ImageJobTracker({userId,sessionId,turnId,tracking,onUpdate}: Props) {
  const { state, startedAt, expectJob, prompt } = tracking;
  useEffect(() => {
    if (state === 'paused') return;
    let stopped = false, timer: number | undefined, failures = 0, found = state === 'pending';
    let requestController: AbortController | undefined;
    const data = { user_id:userId, session_id:sessionId, turn_id:turnId };
    const pause = (note: string) => onUpdate(sessionId,turnId,{ imageTracking:{state:'paused',startedAt,expectJob:expectJob || found,prompt,note} });
    async function tick() {
      if (stopped) return;
      if (Date.now() - startedAt > 10 * 60_000) { pause('Automatic checking paused. Check status to resume.'); return; }
      requestController = new AbortController();
      const timeout = window.setTimeout(() => requestController?.abort(),25_000);
      let next = 5_000;
      try {
        const job = await getImageStatus(data,requestController.signal);
        if (stopped) return;
        failures = 0;
        if (!job) {
          if (!expectJob && !found) { onUpdate(sessionId,turnId,{imageTracking:undefined}); return; }
          if (Date.now() - startedAt > 120_000 && !found) { pause('No submitted job found yet. Check status before submitting again.'); return; }
        } else {
          found = true;
          if (isImageJobFinished(job.status)) { onUpdate(sessionId,turnId,{image:job,imageTracking:undefined}); return; }
          onUpdate(sessionId,turnId,{image:job,imageTracking:{state:'pending',startedAt,expectJob:true,prompt}});
        }
      } catch {
        if (stopped) return;
        failures++;
        if (failures >= 4) { pause('Could not check image status. The server may still be working.'); return; }
        next = Math.min(5_000 * 2 ** failures,30_000);
      } finally { window.clearTimeout(timeout); }
      if (!stopped) timer = window.setTimeout(tick,next);
    }
    void tick();
    return () => { stopped=true; window.clearTimeout(timer); requestController?.abort(); };
  },[userId,sessionId,turnId,state,startedAt,expectJob,prompt,onUpdate]);
  return null;
}
