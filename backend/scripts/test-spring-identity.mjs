import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
const base = 'http://127.0.0.1:5100/api/v1';
const nodeBase = 'http://127.0.0.1:5001/api/v1';
const call = (path, token, method='GET', body) => fetch(`${base}${path}`, {
  method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type':'application/json' } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
const login = await call('/auth/login', null, 'POST', { email:process.env.KLL_ADMIN_EMAIL, password:process.env.KLL_ADMIN_PASSWORD });
assert.equal(login.status,200,'Java login');
const credentials=await login.json();
assert.ok(credentials.accessToken && credentials.refreshToken);
const me=await call('/auth/me',credentials.accessToken);
assert.equal(me.status,200,'Java authenticated current-user API');
await me.json();
const noAuth=await call('/admin/users');
assert.equal(noAuth.status,401,'admin APIs reject anonymous access');
const userList=await call('/admin/users',credentials.accessToken);
assert.equal(userList.status,200,'configured super admin can list users');
const nodeUsersResponse=await fetch(`${nodeBase}/admin/users`,{headers:{authorization:`Bearer ${credentials.accessToken}`}});
assert.equal(nodeUsersResponse.status,200,'Node accepts Java-issued access token');
const signature=(row)=>({id:row.id,email:row.email,displayName:row.displayName,active:row.active,roles:[...(row.roles||[])].sort()});
const javaUsers=(await userList.json()).users.map(signature).sort((a,b)=>a.id.localeCompare(b.id));
const nodeUsers=(await nodeUsersResponse.json()).users.map(signature).sort((a,b)=>a.id.localeCompare(b.id));
assert.deepEqual(javaUsers,nodeUsers,'Java and Node user-list schemas and assignments');
const [javaRolesResponse,nodeRolesResponse]=await Promise.all([
  call('/admin/roles',credentials.accessToken),fetch(`${nodeBase}/admin/roles`,{headers:{authorization:`Bearer ${credentials.accessToken}`}}),
]);
assert.equal(javaRolesResponse.status,200);assert.equal(nodeRolesResponse.status,200);
const roleKey=(row)=>({id:row.id,name:row.name,permissions:[...(row.permissions||[])].sort()});
assert.deepEqual((await javaRolesResponse.json()).roles.map(roleKey).sort((a,b)=>a.id.localeCompare(b.id)),(await nodeRolesResponse.json()).roles.map(roleKey).sort((a,b)=>a.id.localeCompare(b.id)),'Java and Node role/permission records');
const permissionList=await call('/admin/permissions',credentials.accessToken);
assert.equal(permissionList.status,200,'permission administration read');
const [javaBadLogin,nodeBadLogin]=await Promise.all([
  call('/auth/login',null,'POST',{email:process.env.KLL_ADMIN_EMAIL,password:'invalid-kll-password'}),
  fetch(`${nodeBase}/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:process.env.KLL_ADMIN_EMAIL,password:'invalid-kll-password'})}),
]);
assert.equal(javaBadLogin.status,401);assert.equal(nodeBadLogin.status,401);
assert.deepEqual(await javaBadLogin.json(),await nodeBadLogin.json(),'invalid-login error body parity');

const email=`spring-identity-${Date.now()}@example.invalid`;
let createdId;
try {
  const createdResponse=await call('/admin/users',credentials.accessToken,'POST',{email,displayName:'Spring Identity Test',password:'KLL-spring-identity-Temporary-2026!','role':'CONTENT_MANAGER'});
  assert.equal(createdResponse.status,201,'admin user create');
  createdId=(await createdResponse.json()).user.id;
  const memberLogin=await call('/auth/login',null,'POST',{email,password:'KLL-spring-identity-Temporary-2026!'});
  assert.equal(memberLogin.status,200,'newly-created user can log in');
  const member=(await memberLogin.json());
  assert.ok(member.refreshToken);
  const passwordChange=await call('/auth/password',member.accessToken,'POST',{currentPassword:'KLL-spring-identity-Temporary-2026!',newPassword:'KLL-spring-identity-Changed-2026!'});
  assert.equal(passwordChange.status,204,'password change');
  const oldPassword=await call('/auth/login',null,'POST',{email,password:'KLL-spring-identity-Temporary-2026!'});
  assert.equal(oldPassword.status,401,'old password stops working');
  const newPassword=await call('/auth/login',null,'POST',{email,password:'KLL-spring-identity-Changed-2026!'});
  assert.equal(newPassword.status,200,'new password works');
  const oldRefresh=await call('/auth/refresh',null,'POST',{refreshToken:member.refreshToken});
  assert.equal(oldRefresh.status,401,'password change revokes refresh tokens');
  const rolesForbidden=await call('/admin/roles',member.accessToken);
  assert.equal(rolesForbidden.status,403,'non-super-admin is denied role administration');
  const nodeRolesForbidden=await fetch(`${nodeBase}/admin/roles`,{headers:{authorization:`Bearer ${member.accessToken}`}});
  assert.equal(nodeRolesForbidden.status,403,'Node and Java role-denial parity');
  const changed=await call(`/admin/users/${createdId}/role`,credentials.accessToken,'PATCH',{role:'ENQUIRY_MANAGER'});
  assert.equal(changed.status,200,'role assignment update');
  const staleRoleDenied=await call('/admin/roles',member.accessToken);
  assert.equal(staleRoleDenied.status,403,'role changes are checked against current MySQL assignment');
  const deleted=await call(`/admin/users/${createdId}`,credentials.accessToken,'DELETE');
  assert.equal(deleted.status,204,'admin user delete');
  createdId=undefined;
} finally {
  if(createdId) await call(`/admin/users/${createdId}`,credentials.accessToken,'DELETE');
}

const refreshed=await call('/auth/refresh',null,'POST',{refreshToken:credentials.refreshToken});
assert.equal(refreshed.status,200,'refresh rotates refresh token');
const rotated=await refreshed.json();
assert.notEqual(rotated.refreshToken,credentials.refreshToken);
const oldRefresh=await call('/auth/refresh',null,'POST',{refreshToken:credentials.refreshToken});
assert.equal(oldRefresh.status,401,'old refresh token is revoked');
const logout=await call('/auth/logout',null,'POST',{refreshToken:rotated.refreshToken});
assert.equal(logout.status,204,'logout revokes refresh token');
const revokedRefresh=await call('/auth/refresh',null,'POST',{refreshToken:rotated.refreshToken});
assert.equal(revokedRefresh.status,401,'logged-out refresh token cannot be reused');
console.log('PASS: Java/Node login error and user/role response parity; current-role authorization');
console.log('PASS: user CRUD, password change, permissions read, SUPER_ADMIN role denial');
console.log('PASS: refresh rotation, prior-token revocation and logout');
