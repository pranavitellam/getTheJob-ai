let model
const cache=new Map()
self.onmessage=async({data})=>{
 try{
   if(!model){
     const source="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js"
     const {pipeline,env}=await import(/* @vite-ignore */ source)
     env.allowLocalModels=false
     env.backends.onnx.wasm.numThreads=1
     env.backends.onnx.wasm.proxy=false
     model=await pipeline("feature-extraction","Xenova/all-MiniLM-L6-v2",{dtype:"q8",device:"wasm"})
   }
   const missing=[...new Set(data)].filter(s=>!cache.has(s))
   for(let i=0;i<missing.length;i+=6){
     const batch=missing.slice(i,i+6)
     const output=await model(batch,{pooling:"mean",normalize:true})
     output.tolist().forEach((v,k)=>cache.set(batch[k],v))
     output.dispose?.()
     postMessage({progress:Math.min(i+6,missing.length),total:missing.length})
   }
   postMessage({vectors:data.map(s=>cache.get(s))})
   if(cache.size>512)cache.clear()
 }catch(err){console.warn("Semantic model unavailable",err.name);postMessage({failed:true})}
}
