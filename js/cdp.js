// ES module (background). Klik CDP (chrome.debugger): generate fallback, klik kanan, dan sisip teks.
// Dipanggil dari background.js (router). Logika sama dengan Nano Auto Flow 1.6.0.

export async function runImageCdpGenerate(tabId) {
  const debuggee={tabId}; let attached=false;
  try {
    await debuggerAttach(debuggee); attached=true;
    await debuggerCommand(debuggee,'Runtime.enable',{});
    await debuggerCommand(debuggee,'DOM.enable',{});

    const objectId=await findExactCreateObject(debuggee);
    if (!objectId) throw new Error('Tombol exact Create Image tidak ditemukan oleh browser.');

    try { await debuggerCommand(debuggee,'DOM.scrollIntoViewIfNeeded',{objectId}); } catch(_) {}
    try { await debuggerCommand(debuggee,'DOM.focus',{objectId}); } catch(_) {
      try { await debuggerCommand(debuggee,'Runtime.callFunctionOn',{objectId,functionDeclaration:'function(){this.focus();return true;}',returnByValue:true}); } catch(_) {}
    }

    const box=await debuggerCommand(debuggee,'DOM.getBoxModel',{objectId});
    const quad=box?.model?.border || box?.model?.content;
    if (!Array.isArray(quad) || quad.length<8) throw new Error('Koordinat tombol Create Image tidak ditemukan.');
    const x=(quad[0]+quad[2]+quad[4]+quad[6])/4;
    const y=(quad[1]+quad[3]+quad[5]+quad[7])/4;

    await debuggerCommand(debuggee,'Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none',buttons:0,pointerType:'mouse'});
    await wait(35);
    await debuggerCommand(debuggee,'Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1,pointerType:'mouse'});
    await wait(45);
    await debuggerCommand(debuggee,'Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1,pointerType:'mouse'});
    await wait(300);

    let state=await evaluateImageState(debuggee);
    return {clicked:true,started:!!state.started,x:Math.round(x),y:Math.round(y),state};
  } catch(error) {
    const msg=error?.message || String(error);
    if (/another debugger|already attached|cannot attach/i.test(msg)) {
      throw new Error('Chrome tidak dapat attach sementara untuk klik Image. Tutup DevTools/Inspect pada tab Flow lalu coba lagi.');
    }
    throw error;
  } finally {
    if (attached) { try { await debuggerDetach(debuggee); } catch(_) {} }
  }
}

async function findExactCreateObject(debuggee) {
  const res=await debuggerCommand(debuggee,'Runtime.evaluate',{
    expression:`(() => {
      const n=v=>String(v||'').replace(/\\s+/g,' ').trim().toLowerCase();
      const vis=e=>{if(!e)return false;const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity||1)!==0&&r.width>0&&r.height>0};
      const ex=document.querySelector('button[aria-label="Start generation"]'); if(ex&&vis(ex)&&!ex.disabled) return ex; return Array.from(document.querySelectorAll('button[aria-disabled="false"],button')).find(b=>{
        if(!vis(b)||b.disabled||b.getAttribute('aria-disabled')==='true')return false;
        const t=n(b.textContent),p=n(b.parentElement?.textContent),c=String(b.className||'');
        return t.includes('arrow_forward')&&t.includes('create')&&(p.includes('nano banana')||b.parentElement?.classList?.contains('sc-5c3af813-10')||/sc-e8425ea6-0|sc-d3791a4f-4|sc-5c3af813-5/.test(c));
      })||null;
    })()`, returnByValue:false
  });
  return res?.result?.objectId || null;
}

async function evaluateImageState(debuggee) {
  const res=await debuggerCommand(debuggee,'Runtime.evaluate',{
    expression:`(() => {
      const n=v=>String(v||'').replace(/\\s+/g,' ').trim().toLowerCase();
      const busy=!!document.querySelector('[aria-busy="true"],[role="progressbar"],progress') || Array.from(document.querySelectorAll('[role="alert"],[aria-live]')).some(e=>/generating|creating|membuat|memproses|rendering|queued|antri|%/.test(n(e.textContent)));
      const btn=Array.from(document.querySelectorAll('button')).find(b=>{const t=n(b.textContent),p=n(b.parentElement?.textContent);return t.includes('arrow_forward')&&t.includes('create')&&(p.includes('nano banana')||b.parentElement?.classList?.contains('sc-5c3af813-10'))});
      const disabled=!btn||btn.disabled||btn.getAttribute('aria-disabled')==='true';
      return {started:busy||disabled,busy,disabled};
    })()`,returnByValue:true
  });
  return res?.result?.value || {started:false,busy:false,disabled:false};
}






function debuggerAttach(debuggee){return new Promise((resolve,reject)=>chrome.debugger.attach(debuggee,'1.3',()=>{const e=chrome.runtime.lastError;e?reject(new Error(e.message)):resolve()}))}
function debuggerDetach(debuggee){return new Promise((resolve,reject)=>chrome.debugger.detach(debuggee,()=>{const e=chrome.runtime.lastError;e?reject(new Error(e.message)):resolve()}))}
function debuggerCommand(debuggee,method,params={}){return new Promise((resolve,reject)=>chrome.debugger.sendCommand(debuggee,method,params,(result)=>{const e=chrome.runtime.lastError;e?reject(new Error(`${method}: ${e.message}`)):resolve(result||{})}))}
const wait=ms=>new Promise(r=>setTimeout(r,ms));



// Sisip teks sebagai input tepercaya ke elemen yang sudah fokus (dipakai bila execCommand gagal).
export async function runCdpInsertText(tabId, text) {
  const debuggee = { tabId }; let attached = false;
  try {
    await debuggerAttach(debuggee); attached = true;
    await debuggerCommand(debuggee, "Input.insertText", { text: String(text) });
    return { inserted: true };
  } finally {
    if (attached) { try { await debuggerDetach(debuggee); } catch (_) {} }
  }
}

// Klik kanan tepercaya di koordinat viewport (dipakai bila klik kanan DOM tidak memunculkan menu).
export async function runCdpRightClick(tabId, x, y) {
  const debuggee = { tabId }; let attached = false;
  try {
    await debuggerAttach(debuggee); attached = true;
    const point = { x: Math.round(x), y: Math.round(y), button: "right", clickCount: 1 };
    await debuggerCommand(debuggee, "Input.dispatchMouseEvent", { type: "mouseMoved", x: point.x, y: point.y });
    await debuggerCommand(debuggee, "Input.dispatchMouseEvent", { ...point, type: "mousePressed" });
    await debuggerCommand(debuggee, "Input.dispatchMouseEvent", { ...point, type: "mouseReleased" });
    return { clicked: true };
  } finally {
    if (attached) { try { await debuggerDetach(debuggee); } catch (_) {} }
  }
}
