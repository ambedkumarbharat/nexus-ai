import { useRef, useState } from 'react';
import { Download, Maximize, X, RefreshCw, Copy, Check, Loader, ImageOff, ZoomIn } from 'lucide-react';
import type { ImageJob, ImageTracking } from '../services/imageService';
interface Props { image?: ImageJob; tracking?: ImageTracking; requestText: string; onCheck: () => void; onReuse: () => void }
export default function ImageMessage({image,tracking,requestText,onCheck,onReuse}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom,setZoom] = useState(false);
  const [copied,setCopied] = useState(false);
  const [downloadBusy,setDownloadBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [brokenUrl,setBrokenUrl] = useState('');
  if (!image && (!tracking || (tracking.state === 'discover' && !tracking.expectJob))) return null;
  const url = image?.image_url;
  const ready = image?.status === 'succeeded' && !!url;
  const failed = image?.status === 'failed' || image?.status === 'blocked';
  const paused = tracking?.state === 'paused';
  async function download() {
    if (!url || downloadBusy) return;
    setDownloadBusy(true); setNotice('');
    try {
      const response = await fetch(url,{signal:AbortSignal.timeout(30_000)});
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error('Unexpected image format');
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href=objectUrl; a.download=`nexus-${image?.job_id ?? 'image'}.${blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png'}`;
      document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(objectUrl),10_000);
    } catch { setNotice('Direct download unavailable. Open the original image and save it from your browser.'); }
    finally { setDownloadBusy(false); }
  }
  async function copy() { try { await navigator.clipboard.writeText(requestText); setCopied(true); } catch { setNotice('Could not copy the request.'); } }
  return <div className="nx-image-card">
    {ready && url ? <>
      {brokenUrl === url ? <div className="nx-image-state" role="status"><ImageOff size={28}/><strong>Image could not be loaded</strong><a href={url} target="_blank" rel="noreferrer">Open original image</a><button type="button" onClick={()=>setBrokenUrl('')}>Retry preview</button></div> : <button type="button" className="nx-image-preview" aria-label="Expand generated image" onClick={()=>{setZoom(false);dialog.current?.showModal()}}><img src={url} alt="AI-generated image" loading="lazy" onError={()=>setBrokenUrl(url)}/><span><Maximize size={16}/> Expand</span></button>}
      <div className="nx-image-meta"><Check size={14}/> Image ready <span>· SenseNova U1.5 Lite</span></div>
      <div className="nx-image-actions">
        <button type="button" disabled={downloadBusy} onClick={()=>void download()}><Download size={15}/>{downloadBusy?'Downloading…':'Download'}</button>
        <button type="button" onClick={()=>{setZoom(false);dialog.current?.showModal()}}><Maximize size={15}/> Expand</button>
        <button type="button" disabled={!requestText} onClick={()=>void copy()}>{copied?<Check size={15}/>:<Copy size={15}/>} {copied?'Copied':'Copy request'}</button>
        <button type="button" disabled={!requestText} onClick={onReuse}><RefreshCw size={15}/> Create variation</button>
        <a href={url} target="_blank" rel="noreferrer">Open original</a>
      </div>
      <dialog ref={dialog} className="nx-image-dialog" onClose={()=>setZoom(false)} aria-label="Image preview">
        <div className="nx-dialog-toolbar"><button type="button" onClick={()=>setZoom(v=>!v)} aria-pressed={zoom}><ZoomIn size={18}/> {zoom?'Fit':'Zoom'}</button><button type="button" disabled={downloadBusy} onClick={()=>void download()}><Download size={18}/> Save</button><button type="button" aria-label="Close preview" onClick={()=>dialog.current?.close()}><X size={20}/></button></div>
        <div className={`nx-dialog-image ${zoom?'zoomed':''}`}><img src={url} alt="Expanded AI-generated image"/></div>
      </dialog>
    </> : <div className={`nx-image-state ${failed||paused?'nx-image-static':''}`} role="status" aria-live="polite">
      {failed||paused?<ImageOff size={30}/>:<Loader className="nx-image-spin" size={32}/>}
      <strong>{failed ? image?.status==='blocked'?'Image request blocked':'Image generation failed' : paused?'Status check paused':image?'Creating your image…':'Submitting image request…'}</strong>
      <span>{failed ? image?.error_message || 'Try a different request.' : paused?tracking?.note : 'SenseNova U1.5 Lite · You can keep chatting.'}</span>
      {!failed&&!paused&&<div className="nx-image-indeterminate" aria-hidden="true"><i/></div>}
      <div className="nx-image-actions">
        {paused&&<button type="button" onClick={onCheck}><RefreshCw size={15}/> Check status</button>}
        {failed&&<button type="button" onClick={onReuse}>Revise request</button>}
      </div>
    </div>}
    {notice&&<p className="nx-image-notice" role="status">{notice}</p>}
  </div>;
}
