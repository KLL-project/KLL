package com.kll.identity;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRoleRepository extends JpaRepository<UserRole,UserRole.Key> { List<UserRole> findByUserId(String userId); void deleteByUserId(String userId); boolean existsByRoleId(String roleId); }
