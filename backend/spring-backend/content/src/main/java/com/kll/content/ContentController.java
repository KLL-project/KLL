package com.kll.content;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class ContentController {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  public ContentController(JdbcTemplate db, ObjectMapper json) { this.db = db; this.json = json; }

  private static final RowMapper<Map<String,Object>> BLOG = (r,n) -> {
    var m = new LinkedHashMap<String,Object>(); m.put("id",r.getString("id"));m.put("slug",r.getString("slug"));m.put("title",r.getString("title"));m.put("category",r.getString("category"));m.put("content",r.getString("content"));m.put("status",r.getString("status"));m.put("publishedAt",r.getTimestamp("publishedAt"));m.put("seoTitle",r.getString("seoTitle"));m.put("seoDescription",r.getString("seoDescription"));m.put("createdAt",r.getTimestamp("createdAt"));m.put("updatedAt",r.getTimestamp("updatedAt"));
    m.put("images", dbImages(r, m.get("id").toString())); return m;
  };
  private static List<Map<String,Object>> dbImages(ResultSet ignored, String id) { return List.of(); }
  private static final RowMapper<Map<String,Object>> SERVICE = (r,n) -> Map.of("id",r.getString("id"),"slug",r.getString("slug"),"name",r.getString("name"),"blurb",r.getString("blurb"),"active",r.getBoolean("active"),"sortOrder",r.getInt("sortOrder"),"updatedAt",r.getTimestamp("updatedAt"));

  @GetMapping("/blogs") public Map<String,Object> publicBlogs() { return Map.of("blogs", db.query("SELECT * FROM Blog WHERE status='PUBLISHED' AND publishedAt<=NOW(3) ORDER BY publishedAt DESC", BLOG)); }
  @GetMapping("/blogs/{slug}") public Map<String,Object> publicBlog(@PathVariable String slug) { var rows=db.query("SELECT * FROM Blog WHERE slug=? AND status='PUBLISHED' AND publishedAt<=NOW(3)",BLOG,slug); if(rows.isEmpty()) throw notFound("Article not found."); return Map.of("blog",rows.get(0)); }
  @GetMapping("/admin/blogs") public Map<String,Object> adminBlogs(@RequestParam(required=false) String q,@RequestParam(required=false) String status) { var rows=db.query("SELECT * FROM Blog ORDER BY updatedAt DESC",BLOG); String term=q==null?"":q.toLowerCase(); return Map.of("blogs",rows.stream().filter(b->status==null||status.equalsIgnoreCase(String.valueOf(b.get("status")))).filter(b->term.isBlank()||(String.valueOf(b.get("title"))+" "+b.get("slug")).toLowerCase().contains(term)).toList()); }
  @PostMapping("/blogs") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> createBlog(@Valid @RequestBody BlogInput in) { String id=UUID.randomUUID().toString(); String status=in.status()==null?"DRAFT":in.status().toUpperCase(); validateStatus(status); LocalDateTime now=LocalDateTime.now(); try { db.update("INSERT INTO Blog(id,slug,title,category,content,status,publishedAt,seoTitle,seoDescription,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?,?)",id,in.slug(),in.title(),in.category(),in.content(),status,in.publishedAt()==null?null:in.publishedAt().toLocalDateTime(),in.seoTitle(),in.seoDescription(),now,now); } catch(org.springframework.dao.DuplicateKeyException e){throw new ResponseStatusException(HttpStatus.CONFLICT,"Blog slug already exists.");} return Map.of("blog",db.queryForObject("SELECT * FROM Blog WHERE id=?",BLOG,id)); }
  @PatchMapping("/blogs/{id}") public Map<String,Object> updateBlog(@PathVariable String id,@RequestBody BlogUpdate in) { var old=one("SELECT * FROM Blog WHERE id=?",BLOG,id,"Blog not found."); String status=in.status()==null?String.valueOf(old.get("status")):in.status().toUpperCase();validateStatus(status); try { db.update("UPDATE Blog SET slug=?,title=?,category=?,content=?,status=?,publishedAt=?,seoTitle=?,seoDescription=?,updatedAt=? WHERE id=?", val(in.slug(),old.get("slug")),val(in.title(),old.get("title")),val(in.category(),old.get("category")),val(in.content(),old.get("content")),status,in.publishedAt()==null?old.get("publishedAt"):in.publishedAt().toLocalDateTime(),val(in.seoTitle(),old.get("seoTitle")),val(in.seoDescription(),old.get("seoDescription")),LocalDateTime.now(),id); } catch(org.springframework.dao.DuplicateKeyException e){throw new ResponseStatusException(HttpStatus.CONFLICT,"Blog slug already exists.");} return Map.of("blog",one("SELECT * FROM Blog WHERE id=?",BLOG,id,"Blog not found.")); }
  @DeleteMapping("/blogs/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteBlog(@PathVariable String id) { if(db.update("DELETE FROM Blog WHERE id=?",id)==0) throw notFound("Blog not found."); }

  @GetMapping("/admin/media-references/{id}") public Map<String,Object> mediaReference(@PathVariable String id) {
    return Map.of("referenced",db.queryForObject("SELECT EXISTS(SELECT 1 FROM BlogImage WHERE mediaId=?)",Boolean.class,id));
  }

  @GetMapping("/services") public Map<String,Object> publicServices(){return Map.of("services",db.query("SELECT * FROM ServiceItem WHERE active=1 ORDER BY sortOrder ASC",SERVICE));}
  @GetMapping("/admin/services") public Map<String,Object> allServices(){return Map.of("services",db.query("SELECT * FROM ServiceItem ORDER BY sortOrder ASC,name ASC",SERVICE));}
  @PostMapping("/services") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> createService(@Valid @RequestBody ServiceInput in){String id=UUID.randomUUID().toString();try{db.update("INSERT INTO ServiceItem(id,slug,name,blurb,active,sortOrder,updatedAt) VALUES(?,?,?,?,?,?,?)",id,in.slug(),in.name(),in.blurb(),in.active()==null||in.active(),in.sortOrder()==null?0:in.sortOrder(),LocalDateTime.now());}catch(org.springframework.dao.DuplicateKeyException e){throw new ResponseStatusException(HttpStatus.CONFLICT,"Service slug already exists.");}return Map.of("service",one("SELECT * FROM ServiceItem WHERE id=?",SERVICE,id,"Service not found."));}
  @PatchMapping("/services/{id}") public Map<String,Object> updateService(@PathVariable String id,@RequestBody ServiceUpdate in){var old=one("SELECT * FROM ServiceItem WHERE id=?",SERVICE,id,"Service not found.");db.update("UPDATE ServiceItem SET slug=?,name=?,blurb=?,active=?,sortOrder=?,updatedAt=? WHERE id=?",val(in.slug(),old.get("slug")),val(in.name(),old.get("name")),val(in.blurb(),old.get("blurb")),in.active()==null?old.get("active"):in.active(),in.sortOrder()==null?old.get("sortOrder"):in.sortOrder(),LocalDateTime.now(),id);return Map.of("service",one("SELECT * FROM ServiceItem WHERE id=?",SERVICE,id,"Service not found."));}
  @DeleteMapping("/services/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteService(@PathVariable String id){if(db.update("DELETE FROM ServiceItem WHERE id=?",id)==0)throw notFound("Service not found.");}

  @GetMapping("/pages/{slug}") public Map<String,Object> publicPage(@PathVariable String slug){var p=one("SELECT slug,content,published,updatedAt FROM WebsitePage WHERE slug=? AND published=1",(r,n)->page(r),slug,"Page not found.");return Map.of("page",p);}
  @GetMapping("/admin/pages") public Map<String,Object> allPages(){return Map.of("pages",db.query("SELECT slug,content,published,updatedAt FROM WebsitePage ORDER BY slug",(r,n)->page(r)));}
  @PostMapping("/pages") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> createPage(@Valid @RequestBody PageInput in){try{db.update("INSERT INTO WebsitePage(slug,content,published,updatedAt) VALUES(?,?,?,?)",in.slug(),json.writeValueAsString(in.content()),in.published()!=null&&in.published(),LocalDateTime.now());}catch(org.springframework.dao.DuplicateKeyException e){throw new ResponseStatusException(HttpStatus.CONFLICT,"Page slug already exists.");}catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid page content.");}return Map.of("page",one("SELECT slug,content,published,updatedAt FROM WebsitePage WHERE slug=?",(r,n)->page(r),in.slug(),"Page not found."));}
  @PatchMapping("/pages/{slug}") public Map<String,Object> updatePage(@PathVariable String slug,@Valid @RequestBody PageUpdate in){try{db.update("INSERT INTO WebsitePage(slug,content,published,updatedAt) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE content=VALUES(content),published=VALUES(published),updatedAt=VALUES(updatedAt)",slug,json.writeValueAsString(in.content()),in.published(),LocalDateTime.now());}catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid page content.");}return Map.of("page",one("SELECT slug,content,published,updatedAt FROM WebsitePage WHERE slug=?",(r,n)->page(r),slug,"Page not found."));}
  @DeleteMapping("/pages/{slug}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deletePage(@PathVariable String slug){if(db.update("DELETE FROM WebsitePage WHERE slug=?",slug)==0)throw notFound("Page not found.");}

  private Map<String,Object> page(ResultSet r)throws SQLException{try{return Map.of("slug",r.getString("slug"),"content",json.readValue(r.getString("content"),new TypeReference<Map<String,Object>>(){}),"published",r.getBoolean("published"),"updatedAt",r.getTimestamp("updatedAt"));}catch(Exception e){throw new SQLException("Stored page JSON is invalid.",e);}}
  private <T>T one(String sql,RowMapper<T> mapper,String arg,String error){var rows=db.query(sql,mapper,arg);if(rows.isEmpty())throw notFound(error);return rows.get(0);}
  private static Object val(Object value,Object fallback){return value==null?fallback:value;}
  private static void validateStatus(String s){if(!List.of("DRAFT","PUBLISHED","ARCHIVED").contains(s))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid blog status.");}
  private static ResponseStatusException notFound(String m){return new ResponseStatusException(HttpStatus.NOT_FOUND,m);}
  public record BlogInput(@NotBlank @Size(max=180) String slug,@NotBlank @Size(max=240) String title,@NotBlank @Size(max=100) String category,@NotBlank String content,String status,OffsetDateTime publishedAt,@Size(max=240) String seoTitle,@Size(max=500) String seoDescription){}
  public record BlogUpdate(String slug,String title,String category,String content,String status,OffsetDateTime publishedAt,String seoTitle,String seoDescription){}
  public record ServiceInput(@NotBlank @Size(max=120) String slug,@NotBlank @Size(max=160) String name,@NotBlank @Size(max=500) String blurb,Boolean active,Integer sortOrder){}
  public record ServiceUpdate(String slug,String name,String blurb,Boolean active,Integer sortOrder){}
  public record PageInput(@NotBlank @Size(max=120) String slug,Map<String,Object> content,Boolean published){}
  public record PageUpdate(Map<String,Object> content,Boolean published){}
}
