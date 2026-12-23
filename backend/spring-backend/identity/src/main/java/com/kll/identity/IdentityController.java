package com.kll.identity;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class IdentityController {
  private static final List<String> ADMIN_ROLES = List.of("SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER", "ENQUIRY_MANAGER", "REVIEW_MANAGER");
  private static final SecureRandom RANDOM = new SecureRandom();
  private final AdminUserRepository users;
  private final RoleRepository roles;
  private final UserRoleRepository assignments;
  private final RolePermissionRepository rolePermissions;
  private final PermissionRepository permissions;
  private final RefreshTokenRepository refreshTokens;
  private final AuditLogRepository audit;
  private final PasswordEncoder encoder;
  private final String signingSecret;

  public IdentityController(AdminUserRepository users, RoleRepository roles, UserRoleRepository assignments,
      RolePermissionRepository rolePermissions, PermissionRepository permissions, RefreshTokenRepository refreshTokens,
      AuditLogRepository audit, PasswordEncoder encoder, @Value("${KLL_JWT_ACCESS_SECRET:}") String signingSecret) {
    this.users=users; this.roles=roles; this.assignments=assignments; this.rolePermissions=rolePermissions;
    this.permissions=permissions; this.refreshTokens=refreshTokens; this.audit=audit; this.encoder=encoder; this.signingSecret=signingSecret;
  }

  @PostMapping("/auth/login")
  public Map<String,Object> login(@Valid @RequestBody LoginInput input) {
    var user = users.findByEmailIgnoreCase(input.email().trim().toLowerCase()).filter(item -> item.active)
        .filter(item -> encoder.matches(input.password(), item.passwordHash))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect."));
    var userRoles = rolesFor(user.id);
    String refresh = newRefreshToken();
    saveRefresh(user.id, refresh);
    return Map.of("accessToken", accessToken(user, userRoles), "refreshToken", refresh,
        "user", Map.of("id",user.id,"email",user.email,"displayName",user.displayName));
  }

  @PostMapping("/auth/refresh")
  @Transactional
  public Map<String,String> refresh(@Valid @RequestBody RefreshInput input) {
    String hash = sha256(input.refreshToken());
    var current = refreshTokens.findByTokenHash(hash).filter(item -> item.revokedAt == null && item.expiresAt.isAfter(LocalDateTime.now()))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Refresh token expired or revoked."));
    var user = users.findById(current.userId).filter(item -> item.active)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Account inactive."));
    current.revokedAt = LocalDateTime.now(); refreshTokens.save(current);
    String next = newRefreshToken(); saveRefresh(user.id,next);
    return Map.of("accessToken", accessToken(user,rolesFor(user.id)),"refreshToken",next);
  }

  @PostMapping("/auth/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
  @Transactional
  public void logout(@Valid @RequestBody RefreshInput input) {
    refreshTokens.findByTokenHash(sha256(input.refreshToken())).filter(item -> item.revokedAt == null).ifPresent(item -> { item.revokedAt=LocalDateTime.now(); refreshTokens.save(item); });
  }

  @GetMapping("/auth/me")
  public Map<String,Object> me(Authentication authentication) {
    String id = authentication.getName();
    var user = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Admin user not found."));
    return Map.of("user", publicUser(user),"roles",rolesFor(id));
  }

  @PostMapping("/auth/password") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
  public void changePassword(@Valid @RequestBody PasswordInput input,Authentication actor) {
    var user=users.findById(actor.getName()).orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Account inactive."));
    if(!encoder.matches(input.currentPassword(),user.passwordHash)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Current password is incorrect.");
    user.passwordHash=encoder.encode(input.newPassword());user.updatedAt=LocalDateTime.now();users.save(user);
    for(var token:refreshTokens.findByUserId(user.id)) if(token.revokedAt==null) { token.revokedAt=LocalDateTime.now();refreshTokens.save(token); }
    log(user.id,"password.changed","AdminUser",user.id,null);
  }

  @GetMapping("/admin/users")
  public Map<String,Object> listUsers() {
    var result = users.findAll().stream().map(user -> {
      var value = new java.util.LinkedHashMap<String,Object>(publicUser(user)); value.put("createdAt",user.createdAt); value.put("roles",rolesFor(user.id)); return value;
    }).toList();
    return Map.of("users",result);
  }

  @PostMapping("/admin/users") @ResponseStatus(HttpStatus.CREATED)
  @Transactional
  public Map<String,Object> createUser(@Valid @RequestBody CreateUserInput input, Authentication actor) {
    String roleName = supportedRole(input.role());
    if (users.findByEmailIgnoreCase(input.email().trim()).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Email is already registered.");
    var role = ensureRole(roleName);
    var user = new AdminUser(); user.id=UUID.randomUUID().toString(); user.email=input.email().trim().toLowerCase(); user.displayName=input.displayName().trim(); user.passwordHash=encoder.encode(input.password()); user.active=true; user.createdAt=LocalDateTime.now(); user.updatedAt=user.createdAt;
    users.save(user); setRole(user.id,role.id); log(actor.getName(),"user.created","AdminUser",user.id,"{\"role\":\""+role.name+"\"}");
    return Map.of("user",Map.of("id",user.id,"email",user.email,"displayName",user.displayName,"role",role.name));
  }

  @PatchMapping("/admin/users/{id}/role")
  @Transactional
  public Map<String,Object> updateRole(@PathVariable String id,@Valid @RequestBody RoleUpdate input,Authentication actor) {
    if(id.equals(actor.getName()) && Boolean.FALSE.equals(input.active())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"You cannot deactivate your current session account.");
    var user=users.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Admin user not found."));
    var role=ensureRole(supportedRole(input.role())); if(input.active()!=null) user.active=input.active(); user.updatedAt=LocalDateTime.now(); users.save(user); setRole(id,role.id);
    log(actor.getName(),"user.role.updated","AdminUser",id,"{\"role\":\""+role.name+"\",\"active\":"+user.active+"}");
    return Map.of("user",Map.of("id",user.id,"email",user.email,"displayName",user.displayName,"active",user.active,"role",role.name));
  }

  @DeleteMapping("/admin/users/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
  public void deleteUser(@PathVariable String id,Authentication actor) {
    if(id.equals(actor.getName())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"You cannot delete your current account.");
    var user=users.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Admin user not found."));
    assignments.deleteByUserId(id); refreshTokens.deleteAll(refreshTokens.findByUserId(id)); log(actor.getName(),"user.deleted","AdminUser",id,null); users.delete(user);
  }

  @GetMapping("/admin/roles")
  public Map<String,Object> listRoles() {
    var response=roles.findAll().stream().sorted(java.util.Comparator.comparing(r->r.name)).map(role -> {
      var keys=rolePermissions.findByRoleId(role.id).stream().map(link->permissions.findById(link.permissionId).orElse(null)).filter(java.util.Objects::nonNull).map(p->p.key).toList();
      return Map.of("id",role.id,"name",role.name,"createdAt",role.createdAt,"permissions",keys);
    }).toList();
    return Map.of("roles",response);
  }

  @PostMapping("/admin/roles") @ResponseStatus(HttpStatus.CREATED)
  @Transactional
  public Map<String,Object> createRole(@Valid @RequestBody RoleInput input,Authentication actor) {
    String name=supportedAssignableRole(input.name());
    if(roles.findByName(name).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Role already exists.");
    var role=ensureRole(name); log(actor.getName(),"role.created","Role",role.id,null); return Map.of("role",Map.of("id",role.id,"name",role.name,"permissions",List.of()));
  }

  @PatchMapping("/admin/roles/{id}/permissions") @Transactional
  public Map<String,Object> replaceRolePermissions(@PathVariable String id,@Valid @RequestBody RolePermissionsInput input,Authentication actor) {
    var role=roles.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Role not found."));
    var requested=input.permissions().stream().distinct().toList();
    var resolved=requested.stream().map(key->permissions.findByKey(key).orElseThrow(()->new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unknown permission key."))).toList();
    rolePermissions.deleteByRoleId(id);
    for(var permission:resolved) { var link=new RolePermission();link.roleId=id;link.permissionId=permission.id;rolePermissions.save(link); }
    log(actor.getName(),"role.permissions.updated","Role",id,"{\"count\":"+resolved.size()+"}");
    return Map.of("role",Map.of("id",role.id,"name",role.name,"permissions",requested));
  }

  @DeleteMapping("/admin/roles/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
  public void deleteRole(@PathVariable String id,Authentication actor) {
    var role=roles.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Role not found."));
    if(assignments.existsByRoleId(id)) throw new ResponseStatusException(HttpStatus.CONFLICT,"Role is assigned to users.");
    rolePermissions.deleteByRoleId(id); log(actor.getName(),"role.deleted","Role",id,null); roles.delete(role);
  }

  @GetMapping("/admin/permissions")
  public Map<String,Object> listPermissions() { return Map.of("permissions",permissions.findAll().stream().map(p->Map.of("id",p.id,"key",p.key,"description",p.description)).toList()); }

  @PostMapping("/admin/permissions") @ResponseStatus(HttpStatus.CREATED) @Transactional
  public Map<String,Object> createPermission(@Valid @RequestBody PermissionInput input,Authentication actor) {
    if(permissions.findByKey(input.key()).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Permission already exists.");
    var permission=new Permission();permission.id=UUID.randomUUID().toString();permission.key=input.key();permission.description=input.description();permissions.save(permission);
    log(actor.getName(),"permission.created","Permission",permission.id,null); return Map.of("permission",Map.of("id",permission.id,"key",permission.key,"description",permission.description));
  }

  @PatchMapping("/admin/permissions/{id}") @Transactional
  public Map<String,Object> updatePermission(@PathVariable String id,@Valid @RequestBody PermissionUpdate input,Authentication actor) {
    var permission=permissions.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Permission not found."));
    if(input.description()!=null) permission.description=input.description(); permissions.save(permission);
    log(actor.getName(),"permission.updated","Permission",id,null); return Map.of("permission",Map.of("id",permission.id,"key",permission.key,"description",permission.description));
  }

  @DeleteMapping("/admin/permissions/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
  public void deletePermission(@PathVariable String id,Authentication actor) {
    var permission=permissions.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Permission not found."));
    if(rolePermissions.existsByPermissionId(id)) throw new ResponseStatusException(HttpStatus.CONFLICT,"Permission is assigned to roles.");
    log(actor.getName(),"permission.deleted","Permission",id,null); permissions.delete(permission);
  }

  private List<String> rolesFor(String userId) { return assignments.findByUserId(userId).stream().map(link->roles.findById(link.roleId).orElse(null)).filter(java.util.Objects::nonNull).map(role->role.name).toList(); }
  private Role ensureRole(String name) { return roles.findByName(name).orElseGet(()->{var r=new Role();r.id=UUID.randomUUID().toString();r.name=name;r.createdAt=LocalDateTime.now();return roles.save(r);}); }
  private String supportedAssignableRole(String role) { if(!ADMIN_ROLES.contains(role)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unsupported role."); return role; }
  private void setRole(String userId,String roleId) { assignments.deleteByUserId(userId); var link=new UserRole();link.userId=userId;link.roleId=roleId;assignments.save(link); }
  private String supportedRole(String role) { if(!ADMIN_ROLES.contains(role) || role.equals("SUPER_ADMIN")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a supported role."); return role; }
  private Map<String,Object> publicUser(AdminUser user) { return Map.of("id",user.id,"email",user.email,"displayName",user.displayName,"active",user.active); }
  private void saveRefresh(String userId,String raw) { var token=new RefreshToken();token.id=UUID.randomUUID().toString();token.userId=userId;token.tokenHash=sha256(raw);token.expiresAt=LocalDateTime.now().plusDays(30);token.createdAt=LocalDateTime.now();refreshTokens.save(token); }
  private String accessToken(AdminUser user,List<String> userRoles) {
    try {
      long now=System.currentTimeMillis()/1000;
      String header=base64("{\"alg\":\"HS256\",\"typ\":\"JWT\"}");
      String roleJson=userRoles.stream().map(role->"\""+escapeJson(role)+"\"").collect(java.util.stream.Collectors.joining(",","[","]"));
      String payload=base64("{\"sub\":\""+escapeJson(user.id)+"\",\"email\":\""+escapeJson(user.email)+"\",\"roles\":"+roleJson+",\"iat\":"+now+",\"exp\":"+(now+900)+"}");
      String message=header+"."+payload; Mac mac=Mac.getInstance("HmacSHA256");mac.init(new SecretKeySpec(signingSecret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));
      return message+"."+Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(message.getBytes(StandardCharsets.UTF_8)));
    } catch(Exception e) { throw new IllegalStateException("Could not issue access token.",e); }
  }
  private static String base64(String text) { return Base64.getUrlEncoder().withoutPadding().encodeToString(text.getBytes(StandardCharsets.UTF_8)); }
  private static String escapeJson(String value) { return value.replace("\\","\\\\").replace("\"","\\\"").replace("\r","\\r").replace("\n","\\n"); }
  private static String newRefreshToken() { byte[] bytes=new byte[48];RANDOM.nextBytes(bytes);return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes); }
  private static String sha256(String text) { try { return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8))); } catch(Exception e) { throw new IllegalStateException(e); } }
  private void log(String actor,String action,String entity,String entityId,String detail) { var row=new AuditLog();row.id=UUID.randomUUID().toString();row.actorId=actor;row.action=action;row.entity=entity;row.entityId=entityId;row.detail=detail;row.createdAt=LocalDateTime.now();audit.save(row); }

  public record LoginInput(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=200) String password) {}
  public record PasswordInput(@NotBlank @Size(max=200) String currentPassword,@NotBlank @Size(min=12,max=200) String newPassword) {}
  public record RefreshInput(@NotBlank @Size(min=40,max=200) String refreshToken) {}
  public record CreateUserInput(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(min=2,max=120) String displayName,@NotBlank @Size(min=12,max=200) String password,@NotBlank String role) {}
  public record RoleUpdate(@NotBlank String role,Boolean active) {}
  public record RoleInput(@NotBlank @Size(max=40) String name) {}
  public record RolePermissionsInput(@NotNull List<@NotBlank @Size(max=100) String> permissions) {}
  public record PermissionInput(@NotBlank @Size(max=100) String key,@NotBlank @Size(max=240) String description) {}
  public record PermissionUpdate(@Size(max=240) String description) {}
}
