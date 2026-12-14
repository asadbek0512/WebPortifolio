import {
  IN_APP_UA_SOURCE,
  PERF_ATTRIBUTE,
  PERF_CAP_KEY,
  PERF_PREFERENCE_KEY,
  PERF_QUERY_PARAM,
} from '@/lib/perfTier';

/**
 * Tiny blocking script for `<head>`: mirrors the coarse part of `detectAutoTier()` so the very first paint
 * already uses the right CSS tier (no flash of backdrop-filter / blur on phones). `initPerfTier()` re-resolves
 * the authoritative tier after hydration and overwrites the attribute if they differ.
 */
export const PERF_BOOT_SCRIPT = `(function(){try{
var d=document.documentElement,w=window,n=navigator,u=n.userAgent,T=['full','lite','minimal'];
function ok(v){return T.indexOf(v)>-1}
var q=new URLSearchParams(location.search).get('${PERF_QUERY_PARAM}'),t=null;
if(ok(q)){t=q}else{
var p=null,c=null;
try{p=localStorage.getItem('${PERF_PREFERENCE_KEY}')}catch(e){}
try{c=sessionStorage.getItem('${PERF_CAP_KEY}')}catch(e){}
if(ok(p)){t=p}else{
var phone=w.matchMedia('(max-width: 767px)').matches||(w.matchMedia('(pointer: coarse)').matches&&w.innerWidth<1024);
var inapp=/${IN_APP_UA_SOURCE}/i.test(u)||(/iPhone|iPad|iPod/.test(u)&&!/Safari\\//.test(u));
var red=w.matchMedia('(prefers-reduced-motion: reduce)').matches;
var cn=n.connection||{};
var slow=cn.saveData===true||/^(slow-2g|2g|3g)$/.test(cn.effectiveType||'');
var low=(n.deviceMemory&&n.deviceMemory<=2)||(n.hardwareConcurrency&&n.hardwareConcurrency<=2);
t=(red||inapp)?'minimal':phone?((slow||low)?'minimal':'lite'):((slow||low)?'lite':'full');
if(ok(c)&&T.indexOf(c)>T.indexOf(t))t=c;
}}
d.setAttribute('${PERF_ATTRIBUTE}',t)}catch(e){}})();`;
