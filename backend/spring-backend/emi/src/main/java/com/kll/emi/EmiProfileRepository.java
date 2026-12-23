package com.kll.emi;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmiProfileRepository extends JpaRepository<EmiProfileEntity, String> {
  List<EmiProfileEntity> findByActiveTrue();
  Optional<EmiProfileEntity> findBySlugAndActiveTrue(String slug);
}
