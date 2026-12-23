import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url))});

const base='http://127.0.0.1:5100/api/v1';
const login=await fetch(`${base}/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:process.env.KLL_ADMIN_EMAIL,password:process.env.KLL_ADMIN_PASSWORD})});
assert.equal(login.status,200);const {accessToken}=await login.json();const auth={authorization:`Bearer ${accessToken}`};
assert.equal((await fetch(`${base}/admin/media`)).status,401);
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');const unsigned=`${enc({alg:'HS256',typ:'JWT'})}.${enc({sub:'media-negative',roles:['ENQUIRY_MANAGER'],iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+120})}`;const denied=`${unsigned}.${createHmac('sha256',process.env.JWT_ACCESS_SECRET).update(unsigned).digest('base64url')}`;
assert.equal((await fetch(`${base}/admin/media`,{headers:{authorization:`Bearer ${denied}`}})).status,403);
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WioAAAAASUVORK5CYII=','base64');
const prior=await(await fetch(`${base}/admin/media`,{headers:auth})).json();for(const old of prior.media.filter(x=>['integration.png','replacement.png','customer.png','gateway-probe.png'].includes(x.originalName)))await fetch(`${base}/media/${old.id}`,{method:'DELETE',headers:auth});
async function upload(path,name,consent,headers=auth){const form=new FormData();form.append('file',new Blob([png],{type:'image/png'}),name);if(consent!==undefined)form.append('consent',String(consent));return fetch(`${base}${path}`,{method:'POST',headers,body:form});}

assert.equal((await upload('/media','anonymous.png',undefined,{})).status,401,'Anonymous admin upload must return 401');
assert.equal((await upload('/media','wrong-role.png',undefined,{authorization:`Bearer ${denied}`})).status,403,'Wrong-role upload must return 403');
const invalidForm=new FormData();invalidForm.append('file',new Blob(['not an image'],{type:'text/plain'}),'not-image.txt');assert.equal((await fetch(`${base}/media`,{method:'POST',headers:auth,body:invalidForm})).status,400,'Invalid MIME/signature must return 400');
const largeBytes=Buffer.concat([png,Buffer.alloc(10*1024*1024+1-png.length)]);const largeForm=new FormData();largeForm.append('file',new Blob([largeBytes],{type:'image/png'}),'oversized.png');assert.equal((await fetch(`${base}/media`,{method:'POST',headers:auth,body:largeForm})).status,413,'Oversized upload must return 413');

const created=await upload('/media','integration.png');assert.equal(created.status,201,`Gateway admin upload failed HTTP ${created.status}: ${await created.clone().text()}`);const id=(await created.json()).media.id;
let photoId,partnerId;
try{
  const fetched=await fetch(`${base}/media/${id}`,{headers:auth});assert.equal(fetched.status,200);assert.deepEqual(Buffer.from(await fetched.arrayBuffer()),png);
  const replacement=new FormData();replacement.append('file',new Blob([png],{type:'image/png'}),'replacement.png');const replaced=await fetch(`${base}/media/${id}`,{method:'PUT',headers:auth,body:replacement});assert.equal(replaced.status,200,await replaced.clone().text());
  const partnerResponse=await fetch(`${base}/partners`,{method:'POST',headers:{...auth,'content-type':'application/json'},body:JSON.stringify({kind:'banking',name:`media-reference-${Date.now()}`,logoKey:id,active:false})});assert.equal(partnerResponse.status,201);partnerId=(await partnerResponse.json()).partner.id;
  for(const [service,port] of [['content',5105],['feedback',5107],['partner',5108]]){const direct=await fetch(`http://127.0.0.1:${port}/api/v1/admin/media-references/${id}`,{headers:auth});const reference=await fetch(`${base}/admin/media-references/${service}/${id}`,{headers:auth});assert.equal(direct.status,200,`Direct ${service} reference check returned ${direct.status}`);assert.equal(reference.status,200,`Gateway ${service} reference check returned ${reference.status}`);}
  const blockedDelete=await fetch(`${base}/media/${id}`,{method:'DELETE',headers:auth});assert.equal(blockedDelete.status,409,'Referenced media must not be deleted');
  await fetch(`${base}/partners/${partnerId}`,{method:'DELETE',headers:auth});partnerId=undefined;
  const noConsent=await upload('/media/customer-photo','customer.png',false,{});assert.equal(noConsent.status,400,'Customer photo without consent must be rejected');
  const customer=await upload('/media/customer-photo','customer.png',true,{});assert.equal(customer.status,201,`Consented customer photo upload failed HTTP ${customer.status}`);photoId=(await customer.json()).media.id;
  assert.equal((await fetch(`${base}/media/public/${photoId}`)).status,404,'Pending customer photo must remain private');
  const approved=await fetch(`${base}/admin/media/${photoId}`,{method:'PATCH',headers:{...auth,'content-type':'application/json'},body:JSON.stringify({status:'APPROVED',consent:true})});assert.equal(approved.status,200);
  const publicPhoto=await fetch(`${base}/media/public/${photoId}`);assert.equal(publicPhoto.status,200);assert.deepEqual(Buffer.from(await publicPhoto.arrayBuffer()),png);
}finally{if(partnerId)await fetch(`${base}/partners/${partnerId}`,{method:'DELETE',headers:auth});if(photoId)await fetch(`${base}/media/${photoId}`,{method:'DELETE',headers:auth});await fetch(`${base}/media/${id}`,{method:'DELETE',headers:auth});}
console.log('PASS: Java Media gateway admin/customer upload, auth 401/403, MIME/size validation, preview, replacement, consent moderation, public privacy, cross-service reference-safe deletion and cleanup.');
