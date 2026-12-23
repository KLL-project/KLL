package com.kll.gateway;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class ApiCompatibilityGatewayTest {
  @Test void mapsEveryPublicApiPrefixToItsOwner() {
    assertEquals("identity", ApiCompatibilityGateway.ownerFor("/api/v1/auth/login"));
    assertEquals("enquiry", ApiCompatibilityGateway.ownerFor("/api/v1/enquiries"));
    assertEquals("loan", ApiCompatibilityGateway.ownerFor("/api/v1/eligibility/check"));
    assertEquals("emi", ApiCompatibilityGateway.ownerFor("/api/v1/emi/calculate"));
    assertEquals("content", ApiCompatibilityGateway.ownerFor("/api/v1/blogs/example"));
    assertEquals("faq", ApiCompatibilityGateway.ownerFor("/api/v1/faqs/page/home"));
    assertEquals("feedback", ApiCompatibilityGateway.ownerFor("/api/v1/admin/testimonials"));
    assertEquals("partner", ApiCompatibilityGateway.ownerFor("/api/v1/interest-rates"));
    assertEquals("media", ApiCompatibilityGateway.ownerFor("/api/v1/media/customer-photo"));
  }

  @Test void doesNotRouteUnknownPrefixes() { assertNull(ApiCompatibilityGateway.ownerFor("/api/v1/unknown")); }
  @Test void stripsInternalMediaReferenceServiceSelectorBeforeForwarding() {
    assertEquals("/api/v1/admin/media-references/abc",ApiCompatibilityGateway.destinationPath("content","/api/v1/admin/media-references/content/abc"));
    assertEquals("/api/v1/admin/media-references/abc",ApiCompatibilityGateway.destinationPath("feedback","/api/v1/admin/media-references/feedback/abc"));
    assertEquals("/api/v1/admin/media-references/abc",ApiCompatibilityGateway.destinationPath("partner","/api/v1/admin/media-references/partner/abc"));
  }
}
