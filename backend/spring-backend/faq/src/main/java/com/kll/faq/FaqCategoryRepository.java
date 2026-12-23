package com.kll.faq;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FaqCategoryRepository extends JpaRepository<FaqCategoryEntity, String> {
  Optional<FaqCategoryEntity> findBySlug(String slug);
  List<FaqCategoryEntity> findByActiveTrueOrderBySortOrderAsc();
}
