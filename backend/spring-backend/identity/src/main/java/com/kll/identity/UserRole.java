package com.kll.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.Objects;

@Entity @Table(name="UserRole") @IdClass(UserRole.Key.class)
public class UserRole {
  @Id public String userId;
  @Id public String roleId;
  public static class Key implements Serializable {
    public String userId; public String roleId;
    public Key() {}
    @Override public boolean equals(Object o) { return o instanceof Key k && Objects.equals(userId,k.userId) && Objects.equals(roleId,k.roleId); }
    @Override public int hashCode() { return Objects.hash(userId,roleId); }
  }
}
