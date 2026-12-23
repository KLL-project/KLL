package com.kll.faq;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class FaqController {
  private final FaqRepository repository;
  private final FaqCategoryRepository categories;
  public FaqController(FaqRepository repository) { this(repository, null); }
  @Autowired
  public FaqController(FaqRepository repository, FaqCategoryRepository categories) { this.repository = repository; this.categories = categories; }

  @GetMapping("/faqs")
  public Map<String, List<FaqEntity>> list(@RequestParam(required = false) String category) {
    var faqs = category == null || category.isBlank()
        ? repository.findByPublishedTrueOrderByCategorySlugAscSortOrderAscSourceIndexAsc()
        : repository.findByPublishedTrueAndCategorySlugOrderBySortOrderAscSourceIndexAsc(category);
    return Map.of("faqs", faqs);
  }

  @GetMapping("/faqs/page/{slug}")
  public Map<String, List<FaqEntity>> page(@PathVariable String slug) {
    return Map.of("faqs", repository.findByPublishedTrueAndCategorySlugOrderBySortOrderAscSourceIndexAsc(slug));
  }

  @GetMapping("/admin/faqs")
  public Map<String, Object> adminList(@RequestParam(required = false) String q,
      @RequestParam(required = false) String category, @RequestParam(required = false) Boolean published) {
    var all = repository.findAllByOrderByCategorySlugAscSortOrderAscSourceIndexAsc();
    String query = q == null ? "" : q.trim().toLowerCase();
    var filtered = all.stream().filter(f -> category == null || category.isBlank() || category.equals(f.categorySlug))
        .filter(f -> published == null || published == f.published)
        .filter(f -> query.isEmpty() || (f.question + " " + f.answer + " " + f.categoryName).toLowerCase().contains(query)).toList();
    var duplicateGroups = new LinkedHashMap<String, List<FaqEntity>>();
    for (var faq : all) duplicateGroups.computeIfAbsent(faq.question.trim().toLowerCase(), k -> new ArrayList<>()).add(faq);
    var duplicates = duplicateGroups.values().stream().filter(group -> group.size() > 1).toList();
    return Map.of("faqs", filtered, "categories", categories == null ? List.of() : categories.findByActiveTrueOrderBySortOrderAsc(), "duplicateGroups", duplicates);
  }

  @PostMapping("/faqs")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, FaqEntity> create(@Valid @RequestBody FaqInput input) {
    FaqCategoryEntity category = ensureCategory(input.categorySlug(), input.categoryName());
    int sourceIndex = repository.findAll().stream().mapToInt(f -> f.sourceIndex).max().orElse(0) + 1;
    FaqEntity faq = new FaqEntity();
    faq.id = UUID.randomUUID().toString(); faq.sourceKey = UUID.randomUUID().toString().replace("-", ""); faq.sourceIndex = sourceIndex;
    faq.categorySlug = category.slug; faq.categoryName = category.name; faq.sourceHeading = input.sourceHeading() == null ? "Admin entry" : input.sourceHeading();
    faq.question = input.question().trim(); faq.answer = input.answer().trim(); faq.published = input.published() != null && input.published(); faq.sortOrder = input.sortOrder() == null ? 0 : input.sortOrder();
    faq.createdAt = java.time.LocalDateTime.now(); faq.updatedAt = faq.createdAt;
    return Map.of("faq", repository.save(faq));
  }

  @PatchMapping("/faqs/{id}")
  public Map<String, FaqEntity> update(@PathVariable String id, @Valid @RequestBody FaqUpdate input) {
    FaqEntity faq = repository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "FAQ not found."));
    if (input.categorySlug() != null) { var category = ensureCategory(input.categorySlug(), input.categoryName() == null ? input.categorySlug() : input.categoryName()); faq.categorySlug = category.slug; faq.categoryName = category.name; }
    else if (input.categoryName() != null) faq.categoryName = input.categoryName();
    if (input.question() != null) faq.question = input.question().trim();
    if (input.answer() != null) faq.answer = input.answer().trim();
    if (input.published() != null) faq.published = input.published();
    if (input.sortOrder() != null) faq.sortOrder = input.sortOrder();
    faq.updatedAt = java.time.LocalDateTime.now();
    return Map.of("faq", repository.save(faq));
  }

  @DeleteMapping("/faqs/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable String id) {
    if (!repository.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "FAQ not found.");
    repository.deleteById(id);
  }

  private FaqCategoryEntity ensureCategory(String slug, String name) {
    if (categories == null) throw new IllegalStateException("FAQ category repository is unavailable.");
    return categories.findBySlug(slug).map(existing -> { existing.name = name; existing.active = true; return categories.save(existing); }).orElseGet(() -> {
      var item = new FaqCategoryEntity(); item.id = UUID.randomUUID().toString(); item.slug = slug; item.pageSlug = slug; item.name = name; item.sortOrder = 1000; item.active = true; return categories.save(item);
    });
  }

  public record FaqInput(@NotBlank @Size(max=100) String categorySlug, @NotBlank @Size(max=120) String categoryName,
      @Size(max=180) String sourceHeading, @NotBlank @Size(min=3,max=1000) String question,
      @NotBlank String answer, Boolean published, Integer sortOrder) {}
  public record FaqUpdate(@Size(max=100) String categorySlug, @Size(max=120) String categoryName,
      @Size(min=3,max=1000) String question, String answer, Boolean published, Integer sortOrder) {}
}
