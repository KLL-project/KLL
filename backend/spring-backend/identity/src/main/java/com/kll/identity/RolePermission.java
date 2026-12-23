package com.kll.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.Objects;

@Entity @Table(name="RolePermission") @IdClass(RolePermission.Key.class)
public class RolePermission {
  @Id public String roleId;
  @Id public String permissionId;
  public static class Key implements Serializable {
    public String roleId; public String permissionId;
    public Key() {}
    @Override public boolean equals(Object o) { return o instanceof Key k && Objects.equals(roleId,k.roleId) && Objects.equals(permissionId,k.permissionId); }
    @Override public int hashCode() { return Objects.hash(roleId,permissionId); }
  }
}
