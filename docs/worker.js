'use strict';
let invoke;
async function boot(){
  const root = new URL('vendor/py/', self.location.href).href;
  importScripts(root+'pyodide.js');
  const [py, helper] = await Promise.all([
    loadPyodide({indexURL:root, stdin:()=>null}),
    fetch('runner.py').then(r=>{if(!r.ok)throw new Error('Could not load runner');return r.text()})
  ]);
  py.runPython(helper);
  invoke=py.globals.get('attempt');
  self.postMessage({type:'ready',version:py.runPython('f"{sys.version_info.major}.{sys.version_info.minor}"')});
}
self.onmessage=({data})=>{
  try {
    const result=JSON.parse(invoke(JSON.stringify(data)));
    self.postMessage({type:'finished',result});
  } catch(e) {
    self.postMessage({type:'failure',message:String(e)});
  }
};
boot().catch(e=>self.postMessage({type:'failure',message:String(e)}));
