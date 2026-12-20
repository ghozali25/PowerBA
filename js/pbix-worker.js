/* PowerBA decode worker: .pbix DataModel decode off the main thread.
   Falls back to main-thread decode in index.html when Worker unavailable. */
importScripts('pbix-model.js?v=20261220-1900');
self.onmessage=async e=>{
 const{id,buffer}=e.data||{};
 try{
  const model=await self.PbixModel.decode(buffer);
  self.postMessage({id,ok:true,model});
 }catch(err){self.postMessage({id,ok:false,error:String(err&&err.message||err)});}
};
