import type {AttachmentKind} from './rules';
/** Fictional game camera display modes only, not optical or ballistic design. */
export type VirtualScope='open'|'2x'|'4x';
export const virtualScope=(category:string|undefined,attachment:AttachmentKind|undefined):VirtualScope=>
 category==='melee'?'open':attachment==='scope_2x'?'2x':attachment==='scope_4x'?'4x':'open';
export const virtualScopeLabel=(mode:VirtualScope)=>mode==='2x'?'2×':mode==='4x'?'4×':'OPEN';
export const virtualScopeAttachment=(mode:VirtualScope):AttachmentKind|undefined=>mode==='2x'?'scope_2x':mode==='4x'?'scope_4x':undefined;
