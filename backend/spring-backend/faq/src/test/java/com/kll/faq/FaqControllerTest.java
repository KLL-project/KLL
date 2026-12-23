package com.kll.faq;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class FaqControllerTest {
  @Test void listsPublishedFaqsInRepositoryOrder() {
    FaqRepository repository = mock(FaqRepository.class);
    FaqEntity first = new FaqEntity(); first.id = "one";
    when(repository.findByPublishedTrueOrderByCategorySlugAscSortOrderAscSourceIndexAsc()).thenReturn(List.of(first));
    var response = new FaqController(repository).list(null);
    assertEquals(1, response.get("faqs").size());
    assertEquals("one", response.get("faqs").getFirst().id);
  }

  @Test void filtersPublishedFaqsByCategory() {
    FaqRepository repository = mock(FaqRepository.class);
    when(repository.findByPublishedTrueAndCategorySlugOrderBySortOrderAscSourceIndexAsc("home-loan")).thenReturn(List.of());
    assertTrue(new FaqController(repository).list("home-loan").get("faqs").isEmpty());
    verify(repository).findByPublishedTrueAndCategorySlugOrderBySortOrderAscSourceIndexAsc("home-loan");
  }
}
