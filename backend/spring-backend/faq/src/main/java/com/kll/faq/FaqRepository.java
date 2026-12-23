package com.kll.faq;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FaqRepository extends JpaRepository<FaqEntity, String> {
  List<FaqEntity> findByPublishedTrueOrderByCategorySlugAscSortOrderAscSourceIndexAsc();
  List<FaqEntity> findByPublishedTrueAndCategorySlugOrderBySortOrderAscSourceIndexAsc(String categorySlug);
  List<FaqEntity> findAllByOrderByCategorySlugAscSortOrderAscSourceIndexAsc();
  Optional<FaqEntity> findById(String id);
}
