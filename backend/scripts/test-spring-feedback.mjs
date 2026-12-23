import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
const base='http://127.0.0.1:5100/api/v1';
const login=await fetch(`${base}/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:process.env.KLL_ADMIN_EMAIL,password:process.env.KLL_ADMIN_PASSWORD})});
assert.equal(login.status,200);const {accessToken}=await login.json();const auth={authorization:`Bearer ${accessToken}`,'content-type':'application/json'};
const anon=await fetch(`${base}/admin/feedback`);assert.equal(anon.status,401);
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');const unsigned=`${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:'content-only',roles:['CONTENT_MANAGER'],iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+120})}`;const wrong=`${unsigned}.${createHmac('sha256',process.env.JWT_ACCESS_SECRET).update(unsigned).digest('base64url')}`;
assert.equal((await fetch(`${base}/admin/feedback`,{headers:{authorization:`Bearer ${wrong}`}})).status,403);
const feedback=await fetch(`${base}/feedback`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({displayName:'KLL Integration Test',profession:'Salaried',phone:'+919876543210',email:'kll-integration@example.invalid',feedback:'Automated integration record.',rating:5,consent:true})});assert.equal(feedback.status,201);const f=(await feedback.json()).feedback;
const testimonial=await fetch(`${base}/testimonials`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({displayName:'KLL Integration Test',text:'Automated testimonial integration record.',consent:true})});assert.equal(testimonial.status,201);const t=(await testimonial.json()).testimonial;
try{
  let visible=(await(await fetch(`${base}/feedback/approved`)).json()).feedback;assert.equal(visible.some(x=>x.id===f.id),false,'Pending feedback must not be public');
  let stories=(await(await fetch(`${base}/testimonials`)).json()).testimonials;assert.equal(stories.some(x=>x.id===t.id),false,'Pending testimonial must not be public');
  assert.equal((await fetch(`${base}/admin/feedback/${f.id}`,{method:'PATCH',headers:auth,body:JSON.stringify({status:'APPROVED'})})).status,200);
  assert.equal((await fetch(`${base}/admin/testimonials/${t.id}`,{method:'PATCH',headers:auth,body:JSON.stringify({status:'APPROVED',sortOrder:999999})})).status,200);
  visible=(await(await fetch(`${base}/feedback/approved`)).json()).feedback;assert.equal(visible.some(x=>x.id===f.id),true);
  stories=(await(await fetch(`${base}/testimonials`)).json()).testimonials;assert.equal(stories.some(x=>x.id===t.id),true);
}finally{
  await fetch(`${base}/admin/feedback/${f.id}`,{method:'DELETE',headers:auth});
  await fetch(`${base}/admin/testimonials/${t.id}`,{method:'DELETE',headers:auth});
}
console.log('PASS: Java Feedback consent, pending privacy, approval publication, role denial and cleanup');
