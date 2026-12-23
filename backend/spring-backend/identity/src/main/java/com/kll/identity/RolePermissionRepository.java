package com.kll.identity;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RolePermissionRepository extends JpaRepository<RolePermission,RolePermission.Key> { List<RolePermission> findByRoleId(String roleId); void deleteByRoleId(String roleId); boolean existsByPermissionId(String permissionId); }
