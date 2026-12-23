package com.kll.identity;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PermissionRepository extends JpaRepository<Permission,String> { Optional<Permission> findByKey(String key); }
