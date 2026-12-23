package com.kll.identity;

import java.util.Optional;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken,String> { Optional<RefreshToken> findByTokenHash(String tokenHash); List<RefreshToken> findByUserId(String userId); }
