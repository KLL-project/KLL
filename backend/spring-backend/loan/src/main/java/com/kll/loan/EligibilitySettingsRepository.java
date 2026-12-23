package com.kll.loan;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EligibilitySettingsRepository extends JpaRepository<EligibilitySettingsEntity, String> {
  Optional<EligibilitySettingsEntity> findFirstByActiveTrueOrderByUpdatedAtDesc();
}
