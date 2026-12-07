import { useState } from 'react';
import { ImagePlus, SlidersHorizontal, X, Sparkles } from 'lucide-react';
import { IMAGE_MODEL, IMAGE_STYLES } from '../services/imageService';
import type { ImageStyle } from '../services/imageService';
interface Props { style: ImageStyle; onStyle: (style:ImageStyle)=>void; onClose:()=>void; onPrompt:(prompt:string)=>void; disabled:boolean }
const suggestions = [ ['Cinematic scene','A futuristic research lab, realistic glass, blue ambient light, cinematic framing'], ['Product photo','A premium ceramic coffee cup on a warm neutral backdrop, soft studio lighting'], ['Illustration','A tiny library floating above a mountain village, whimsical editorial illustration'], ['Surprise me','A botanical greenhouse inside a retro-futuristic space station, morning sunlight'] ];
export default function ImageComposer({style,onStyle,onClose,onPrompt,disabled}:Props) {
  const [expanded,setExpanded]=useState(false);
  return <div className="nx-image-composer">
    <div className="nx-image-composer-row"><ImagePlus size={17}/><label htmlFor="nx-image-model" className="nx-sr-only">Image model</label><select id="nx-image-model" value={IMAGE_MODEL} disabled><option value={IMAGE_MODEL}>SenseNova U1.5 Lite · Free tier</option></select><button type="button" className="nx-image-icon" aria-label="Exit image mode" onClick={onClose}><X size={17}/></button></div>
    <div className="nx-image-composer-row"><button type="button" className="nx-image-chip" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><SlidersHorizontal size={15}/> Image settings</button><span className="nx-image-hint">1:1 · {style} · 1 image</span></div>
    {expanded&&<div className="nx-image-settings">
      <span className="nx-image-setting-label">Aspect ratio</span>
      <div className="nx-image-ratios"><button type="button" aria-pressed="true" className="active"><i className="square"/> Square <small>1:1</small></button><button type="button" disabled title="Provider size not tested"><i className="wide"/> Landscape <small>Not tested</small></button><button type="button" disabled title="Provider size not tested"><i className="tall"/> Portrait <small>Not tested</small></button></div>
      <span className="nx-image-setting-label">Visual style</span><div className="nx-image-style-list">{IMAGE_STYLES.map(s=><button key={s} type="button" className={`nx-image-chip ${s===style?'active':''}`} aria-pressed={s===style} onClick={()=>onStyle(s)} disabled={disabled}>{s}</button>)}</div>
      <span className="nx-image-setting-label">Prompt ideas</span><div className="nx-image-style-list">{suggestions.map(([label,prompt])=><button type="button" className="nx-image-chip" key={label} disabled={disabled} onClick={()=>onPrompt(prompt)}><Sparkles size={13}/> {label}</button>)}</div>
    </div>}
  </div>;
}
