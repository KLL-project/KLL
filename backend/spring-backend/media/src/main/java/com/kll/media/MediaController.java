package com.kll.media;

import jakarta.validation.constraints.NotBlank;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class MediaController {
  private static final long MAX_BYTES = 10L * 1024 * 1024;
  private final JdbcTemplate db;
  private final Path root;
  private final org.springframework.web.client.RestClient gateway;
  private static final RowMapper<Map<String,Object>> ROW = (r,n) -> {
    var m = new LinkedHashMap<String,Object>();
    for (String key : List.of("id","storageKey","originalName","mimeType","sizeBytes","sha256","createdAt","kind","status","consent")) {
      try { m.put(key, r.getObject(key)); } catch (SQLException ignored) {}
    }
    return m;
  };

  public MediaController(JdbcTemplate db, @Value("${kll.media.storage-dir}") String directory) throws IOException {
    this.db = db;
    this.gateway = org.springframework.web.client.RestClient.builder().build();
    this.root = Path.of(directory).toAbsolutePath().normalize();
    Files.createDirectories(root);
  }

  @PostMapping(value="/media", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String,Object> upload(@RequestPart("file") MultipartFile file) throws IOException {
    return Map.of("media", store(file, "CONTENT", "APPROVED", false));
  }

  @PostMapping(value="/media/customer-photo", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String,Object> customerPhoto(@RequestPart("file") MultipartFile file, @RequestParam boolean consent) throws IOException {
    if (!consent) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Explicit customer photo consent is required.");
    return Map.of("media", store(file,"CUSTOMER_PHOTO","PENDING",true));
  }

  @GetMapping("/admin/media") public Map<String,Object> list() {
    return Map.of("media",db.query("SELECT * FROM MediaFile ORDER BY createdAt DESC",ROW));
  }

  @PatchMapping("/admin/media/{id}") public Map<String,Object> moderate(@PathVariable String id,@RequestBody Moderation input) {
    if (input.status()==null || !List.of("PENDING","APPROVED","REJECTED").contains(input.status())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid media status.");
    var media = find(id);
    boolean consent = input.consent()==null ? Boolean.TRUE.equals(media.get("consent")) : input.consent();
    if ("APPROVED".equals(input.status()) && "CUSTOMER_PHOTO".equals(media.get("kind")) && !consent) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"A customer photo cannot be approved without consent.");
    db.update("UPDATE MediaFile SET status=?, consent=? WHERE id=?",input.status(),consent,id);
    return Map.of("media",find(id));
  }

  @PutMapping(value="/media/{id}", consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
  public Map<String,Object> replace(@PathVariable String id,@RequestPart("file") MultipartFile file) throws IOException {
    var old=find(id);
    if (!"CONTENT".equals(old.get("kind"))) throw new ResponseStatusException(HttpStatus.CONFLICT,"Customer photo replacement requires a new consented submission.");
    Stored stored = validate(file);
    String key = UUID.randomUUID()+stored.extension(); Path target=safePath(key); Files.copy(file.getInputStream(),target);
    try {
      db.update("UPDATE MediaFile SET storageKey=?,originalName=?,mimeType=?,sizeBytes=?,sha256=? WHERE id=?",key,cleanName(file.getOriginalFilename()),stored.mime(),stored.bytes().length,sha(stored.bytes()),id);
      Files.deleteIfExists(safePath(String.valueOf(old.get("storageKey"))));
      return Map.of("media",find(id));
    } catch (RuntimeException error) { Files.deleteIfExists(target); throw error; }
  }

  @GetMapping("/media/public/{id}") public ResponseEntity<byte[]> publicPreview(@PathVariable String id) throws IOException {
    var rows=db.query("SELECT * FROM MediaFile WHERE id=? AND kind='CUSTOMER_PHOTO' AND status='APPROVED' AND consent=1",ROW,id);
    if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Approved media not found.");
    return fileResponse(rows.get(0),true);
  }

  @GetMapping("/media/{id}") public ResponseEntity<byte[]> preview(@PathVariable String id) throws IOException { return fileResponse(find(id),false); }

  @DeleteMapping("/media/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable String id, jakarta.servlet.http.HttpServletRequest request) throws IOException {
    var media=find(id);
    ensureUnreferenced(id,request.getHeader(HttpHeaders.AUTHORIZATION));
    db.update("DELETE FROM MediaMetadata WHERE mediaId=?",id);
    if (db.update("DELETE FROM MediaFile WHERE id=?",id)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Media not found.");
    Files.deleteIfExists(safePath(String.valueOf(media.get("storageKey"))));
  }

  private void ensureUnreferenced(String id,String authorization) {
    if(authorization==null||authorization.isBlank())throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Authentication required.");
    for(String service:List.of("content","feedback","partner")) {
      try {
        @SuppressWarnings("unchecked") Map<String,Object> result=gateway.get()
            .uri("http://127.0.0.1:5100/api/v1/admin/media-references/"+service+"/"+id)
            .header(HttpHeaders.AUTHORIZATION,authorization).retrieve().body(Map.class);
        if(result!=null&&Boolean.TRUE.equals(result.get("referenced")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Media is still referenced by "+service+" content.");
      } catch(ResponseStatusException error) { throw error; }
      catch(RuntimeException error) { throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Could not verify all media references; deletion was refused."); }
    }
  }

  private Map<String,Object> store(MultipartFile file,String kind,String status,boolean consent) throws IOException {
    Stored stored=validate(file);String id=UUID.randomUUID().toString();String key=UUID.randomUUID()+stored.extension();Path target=safePath(key);
    Files.copy(file.getInputStream(),target);
    try {
      db.update("INSERT INTO MediaFile(id,storageKey,originalName,mimeType,sizeBytes,sha256,createdAt,kind,status,consent) VALUES(?,?,?,?,?,?,?,?,?,?)",id,key,cleanName(file.getOriginalFilename()),stored.mime(),stored.bytes().length,sha(stored.bytes()),LocalDateTime.now(),kind,status,consent);
    } catch(RuntimeException error) { Files.deleteIfExists(target);throw error; }
    return find(id);
  }
  private Stored validate(MultipartFile file) throws IOException {
    if(file==null||file.isEmpty()||file.getSize()>MAX_BYTES) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"File must be non-empty and at most 10 MB.");
    String name=cleanName(file.getOriginalFilename()).toLowerCase();byte[] bytes=file.getBytes();
    String mime=null,extension=null;
    if(bytes.length>=8&&bytes[0]==(byte)0x89&&bytes[1]=='P'&&bytes[2]=='N'&&bytes[3]=='G'&&bytes[4]==13&&bytes[5]==10&&bytes[6]==26&&bytes[7]==10){mime="image/png";extension=".png";}
    else if(bytes.length>=3&&(bytes[0]&255)==255&&(bytes[1]&255)==216&&(bytes[2]&255)==255){mime="image/jpeg";extension=".jpg";}
    else if(bytes.length>=12&&new String(bytes,0,4,java.nio.charset.StandardCharsets.US_ASCII).equals("RIFF")&&new String(bytes,8,4,java.nio.charset.StandardCharsets.US_ASCII).equals("WEBP")){mime="image/webp";extension=".webp";}
    else if(bytes.length>=5&&new String(bytes,0,5,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-")&&name.endsWith(".pdf")){mime="application/pdf";extension=".pdf";}
    if(mime==null||!name.endsWith(extension)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Only matching PNG, JPEG, WebP and PDF files are accepted.");
    return new Stored(bytes,mime,extension);
  }
  private ResponseEntity<byte[]> fileResponse(Map<String,Object> media,boolean isPublic)throws IOException {
    byte[] bytes=Files.readAllBytes(safePath(String.valueOf(media.get("storageKey"))));
    return ResponseEntity.ok().contentType(MediaType.parseMediaType(String.valueOf(media.get("mimeType"))))
        .header("X-Content-Type-Options","nosniff")
        .header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=\""+cleanName(String.valueOf(media.get("originalName")))+"\"")
        .cacheControl(isPublic?CacheControl.noCache():CacheControl.noStore()).body(bytes);
  }
  private Map<String,Object> find(String id) { var rows=db.query("SELECT * FROM MediaFile WHERE id=?",ROW,id);if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Media not found.");return rows.get(0); }
  private Path safePath(String key) { Path path=root.resolve(key).normalize();if(!path.startsWith(root)||Path.of(key).getNameCount()!=1)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid storage key.");return path; }
  private static String cleanName(String name) { String value=StringUtils.cleanPath(name==null?"upload":name).replaceAll("[^A-Za-z0-9._ -]","_");return value.length()>180?value.substring(value.length()-180):value; }
  private static String sha(byte[] bytes) { try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));}catch(Exception error){throw new IllegalStateException(error);} }
  private record Stored(byte[] bytes,String mime,String extension){}
  public record Moderation(@NotBlank String status,Boolean consent){}
}
