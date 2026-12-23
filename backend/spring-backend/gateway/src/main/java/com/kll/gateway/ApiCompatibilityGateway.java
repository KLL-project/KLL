package com.kll.gateway;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.net.URI;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

@RestController
public class ApiCompatibilityGateway {
  private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(ApiCompatibilityGateway.class);
  private static final Map<String, Integer> SHADOW_PORTS = Map.of(
      "identity", 5001, "enquiry", 5002, "loan", 5003, "emi", 5004,
      "content", 5005, "faq", 5006, "feedback", 5007, "partner", 5008, "media", 5009);
  private static final Set<String> HOP_BY_HOP = Set.of("connection", "host", "content-length", "transfer-encoding", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "upgrade");
  private final RestClient client;
  private final boolean shadowNode;
  private final boolean javaFaq;
  private final boolean javaIdentity;
  private final boolean javaEnquiry;
  private final boolean javaContent;
  private final boolean javaFeedback;
  private final boolean javaPartner;
  private final boolean javaMedia;

  public ApiCompatibilityGateway(@Value("${kll.gateway.shadow-node:true}") boolean shadowNode,
      @Value("${kll.gateway.java.faq:true}") boolean javaFaq,
      @Value("${kll.gateway.java.identity:true}") boolean javaIdentity,
      @Value("${kll.gateway.java.enquiry:true}") boolean javaEnquiry,
      @Value("${kll.gateway.java.content:false}") boolean javaContent,
      @Value("${kll.gateway.java.feedback:false}") boolean javaFeedback,
      @Value("${kll.gateway.java.partner:false}") boolean javaPartner,
      @Value("${kll.gateway.java.media:false}") boolean javaMedia) {
    this.client = RestClient.builder().build();
    this.shadowNode = shadowNode;
    this.javaFaq = javaFaq;
    this.javaIdentity = javaIdentity;
    this.javaEnquiry = javaEnquiry;
    this.javaContent = javaContent;
    this.javaFeedback = javaFeedback;
    this.javaPartner = javaPartner;
    this.javaMedia = javaMedia;
  }

  @RequestMapping("/api/v1/**")
  public ResponseEntity<byte[]> forward(HttpServletRequest incoming) throws IOException {
    if (incoming.getRequestURI().equals("/api/v1/health")) return health();
    String owner = ownerFor(incoming.getRequestURI());
    if (owner == null) return ResponseEntity.notFound().build();
    int servicePort = servicePort(owner);
    if (owner.equals("media") && incoming.getMethod().equals("POST")) LOG.info("Forwarding media multipart request to local service port {}", servicePort);
    String query = incoming.getQueryString();
    String destinationPath = destinationPath(owner,incoming.getRequestURI());
    URI destination = URI.create("http://127.0.0.1:" + servicePort + destinationPath + (query == null ? "" : "?" + query));
    HttpMethod method = HttpMethod.valueOf(incoming.getMethod());
    byte[] body = method == HttpMethod.GET || method == HttpMethod.HEAD ? new byte[0] : incoming.getInputStream().readAllBytes();
    return client.method(method).uri(destination).headers(headers -> copyRequestHeaders(incoming, headers))
        .body(body).exchange((request, response) -> {
          HttpHeaders forwarded = new HttpHeaders();
          response.getHeaders().forEach((name, values) -> { if (!HOP_BY_HOP.contains(name.toLowerCase())) forwarded.put(name, values); });
          return ResponseEntity.status(response.getStatusCode()).headers(forwarded).body(response.getBody().readAllBytes());
        });
  }

  private ResponseEntity<byte[]> health() {
    var serviceHealth = SHADOW_PORTS.entrySet().stream().map(entry -> {
      int port = servicePort(entry.getKey());
      String path = usesNode(entry.getKey()) ? "/ready" : "/actuator/health/readiness";
      try {
        var response = client.get().uri("http://127.0.0.1:" + port + path).retrieve().toEntity(byte[].class);
        return Map.of("name", entry.getKey(), "status", response.getStatusCode().is2xxSuccessful() ? "ok" : "fail");
      } catch (RuntimeException failure) { return Map.of("name", entry.getKey(), "status", "down"); }
    }).toList();
    boolean ready = serviceHealth.stream().allMatch(service -> service.get("status").equals("ok"));
    var parts = serviceHealth.stream().map(service -> "{\"name\":\"" + service.get("name") + "\",\"status\":\"" + service.get("status") + "\"}").collect(java.util.stream.Collectors.joining(","));
    String payload = "{\"service\":\"api-gateway\",\"services\":[" + parts + "]}";
    return ResponseEntity.status(ready ? 200 : 503).header(HttpHeaders.CONTENT_TYPE, "application/json").body(payload.getBytes(java.nio.charset.StandardCharsets.UTF_8));
  }

  private int servicePort(String owner) { return SHADOW_PORTS.get(owner) + (usesNode(owner) ? 0 : 100); }
  static String destinationPath(String owner,String path) {
    for(String service:java.util.List.of("content","feedback","partner")) {
      String prefix="/api/v1/admin/media-references/"+service+"/";
      if(owner.equals(service)&&path.startsWith(prefix))return "/api/v1/admin/media-references/"+path.substring(prefix.length());
    }
    return path;
  }
  private boolean usesNode(String owner) { return shadowNode && !((owner.equals("faq") && javaFaq) || (owner.equals("identity") && javaIdentity) || (owner.equals("enquiry") && javaEnquiry) || (owner.equals("content") && javaContent) || (owner.equals("feedback") && javaFeedback) || (owner.equals("partner") && javaPartner) || (owner.equals("media") && javaMedia)); }

  private static void copyRequestHeaders(HttpServletRequest incoming, HttpHeaders target) {
    var names = incoming.getHeaderNames();
    while (names.hasMoreElements()) {
      String name = names.nextElement();
      if (!HOP_BY_HOP.contains(name.toLowerCase())) target.put(name, java.util.Collections.list(incoming.getHeaders(name)));
    }
  }

  static String ownerFor(String path) {
    if (path.startsWith("/api/v1/admin/media-references/content/")) return "content";
    if (path.startsWith("/api/v1/admin/media-references/feedback/")) return "feedback";
    if (path.startsWith("/api/v1/admin/media-references/partner/")) return "partner";
    if (path.startsWith("/api/v1/auth") || path.startsWith("/api/v1/admin/users") || path.startsWith("/api/v1/admin/roles") || path.startsWith("/api/v1/admin/permissions")) return "identity";
    if (path.startsWith("/api/v1/enquiries")) return "enquiry";
    if (path.startsWith("/api/v1/eligibility") || path.startsWith("/api/v1/loans") || path.startsWith("/api/v1/admin/loans")) return "loan";
    if (path.startsWith("/api/v1/emi")) return "emi";
    if (path.startsWith("/api/v1/admin/blogs") || path.startsWith("/api/v1/admin/services") || path.startsWith("/api/v1/admin/pages") || path.startsWith("/api/v1/services") || path.startsWith("/api/v1/blogs") || path.startsWith("/api/v1/pages")) return "content";
    if (path.startsWith("/api/v1/admin/faqs") || path.startsWith("/api/v1/faqs")) return "faq";
    if (path.startsWith("/api/v1/feedback") || path.startsWith("/api/v1/testimonials") || path.startsWith("/api/v1/admin/feedback") || path.startsWith("/api/v1/admin/testimonials")) return "feedback";
    if (path.startsWith("/api/v1/admin/partners") || path.startsWith("/api/v1/admin/interest-rates") || path.startsWith("/api/v1/partners") || path.startsWith("/api/v1/interest-rates")) return "partner";
    if (path.startsWith("/api/v1/admin/media") || path.startsWith("/api/v1/media")) return "media";
    return null;
  }
}
