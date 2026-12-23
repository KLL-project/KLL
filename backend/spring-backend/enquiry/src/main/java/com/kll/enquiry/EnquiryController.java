package com.kll.enquiry;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.regex.PatternSyntaxException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api/v1/enquiries")
public class EnquiryController {
  private static final java.util.regex.Pattern PHONE=java.util.regex.Pattern.compile("^\\+?91[ -]?[6-9]\\d{9}$");
  private static final java.util.List<String> STATUSES=java.util.List.of("NEW","CONTACTED","FOLLOW_UP","IN_PROGRESS","CONVERTED","CLOSED");
  private static final SecureRandom RANDOM=new SecureRandom();
  private final EnquiryRepository enquiries; private final EnquiryNoteRepository notes;
  private final EnquiryAssignmentRepository assignmentHistory; private final EnquiryStatusHistoryRepository statusHistory;
  public EnquiryController(EnquiryRepository enquiries,EnquiryNoteRepository notes,EnquiryAssignmentRepository assignmentHistory,EnquiryStatusHistoryRepository statusHistory) {
    this.enquiries=enquiries;this.notes=notes;this.assignmentHistory=assignmentHistory;this.statusHistory=statusHistory;
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String,Object> create(@Valid @RequestBody EnquiryInput input) {
    if(!PHONE.matcher(input.phone()).matches()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid enquiry details.");
    String reference="ENQ-"+Long.toString(System.currentTimeMillis(),36).toUpperCase()+"-"+randomHex();
    var item=new Enquiry(); item.id=UUID.randomUUID().toString();item.reference=reference;item.name=input.name().trim();item.phone=input.phone().trim();
    item.email=input.email().trim().toLowerCase();item.service=input.service().trim();item.message=input.message().trim();item.source=input.source()==null||input.source().isBlank()?"website":input.source().trim();item.status="NEW";item.createdAt=LocalDateTime.now();item.updatedAt=item.createdAt;
    enquiries.save(item);
    return Map.of("id",item.id,"reference",item.reference,"status",item.status,"createdAt",item.createdAt);
  }

  @GetMapping
  public Map<String,Object> list(@RequestParam(required=false) String status,@RequestParam(required=false) String q,
      @RequestParam(required=false) String assignedTo,@RequestParam(required=false) String service,
      @RequestParam(required=false) LocalDateTime from,@RequestParam(required=false) LocalDateTime to,
      @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="500") int limit) {
    validateStatus(status);
    if(page<0||limit<1||limit>500) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid pagination.");
    var result=enquiries.search(blankNull(status),blankNull(assignedTo),blankNull(service),blankNull(q),from,to,PageRequest.of(page,limit));
    return Map.of("enquiries",result.getContent(),"pagination",Map.of("page",page,"limit",limit,"total",result.getTotalElements(),"pages",result.getTotalPages()));
  }

  @GetMapping("/export.csv")
  public ResponseEntity<byte[]> exportCsv(@RequestParam(required=false) String status,@RequestParam(required=false) String q,
      @RequestParam(required=false) String assignedTo,@RequestParam(required=false) String service) {
    validateStatus(status);
    var rows=enquiries.search(blankNull(status),blankNull(assignedTo),blankNull(service),blankNull(q),null,null,PageRequest.of(0,100000)).getContent();
    var csv=new StringBuilder("id,reference,name,phone,email,service,message,status,createdAt,assignedTo,notes\r\n");
    for(var e:rows) csv.append(cell(e.id)).append(',').append(cell(e.reference)).append(',').append(cell(e.name)).append(',').append(cell(e.phone)).append(',').append(cell(e.email)).append(',').append(cell(e.service)).append(',').append(cell(e.message)).append(',').append(cell(e.status)).append(',').append(cell(String.valueOf(e.createdAt))).append(',').append(cell(e.assignedTo)).append(',').append(cell(e.notes)).append("\r\n");
    return ResponseEntity.ok().contentType(new MediaType("text","csv",StandardCharsets.UTF_8)).header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=kll-enquiries.csv").body(csv.toString().getBytes(StandardCharsets.UTF_8));
  }

  @GetMapping("/{id}")
  public Map<String,Object> details(@PathVariable String id) {
    var item=requireEnquiry(id);
    return Map.of("enquiry",item,"notes",notes.findByEnquiryIdOrderByCreatedAtAsc(id),"assignments",assignmentHistory.findByEnquiryIdOrderByAssignedAtAsc(id),"history",statusHistory.findByEnquiryIdOrderByCreatedAtAsc(id));
  }

  @PatchMapping("/{id}") @Transactional
  public Map<String,Enquiry> update(@PathVariable String id,@Valid @RequestBody EnquiryUpdate input,Authentication actor) {
    var item=requireEnquiry(id);String oldStatus=item.status;String oldNotes=item.notes;String oldAssigned=item.assignedTo;
    if(input.status()!=null) { validateStatus(input.status()); item.status=input.status(); }
    if(input.notes()!=null) { if(input.notes().length()>4000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid enquiry update.");item.notes=input.notes(); }
    if(input.assignedTo()!=null) { if(!input.assignedTo().isBlank()&&!input.assignedTo().matches("^[0-9a-fA-F-]{36}$")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid enquiry update.");item.assignedTo=input.assignedTo().isBlank()?null:input.assignedTo(); }
    item.updatedAt=LocalDateTime.now();enquiries.save(item);
    if(input.status()!=null&&!input.status().equals(oldStatus)) {var row=new EnquiryStatusHistory();row.id=UUID.randomUUID().toString();row.enquiryId=id;row.oldStatus=oldStatus;row.newStatus=input.status();row.changedBy=actor.getName();row.createdAt=LocalDateTime.now();statusHistory.save(row);}
    if(input.notes()!=null&&!input.notes().equals(oldNotes)) {var row=new EnquiryNote();row.id=UUID.randomUUID().toString();row.enquiryId=id;row.authorId=actor.getName();row.note=input.notes();row.createdAt=LocalDateTime.now();notes.save(row);}
    if(input.assignedTo()!=null&&!java.util.Objects.equals(item.assignedTo,oldAssigned)&&item.assignedTo!=null) {var row=new EnquiryAssignment();row.id=UUID.randomUUID().toString();row.enquiryId=id;row.assignedTo=item.assignedTo;row.assignedAt=LocalDateTime.now();assignmentHistory.save(row);}
    return Map.of("enquiry",item);
  }

  @PostMapping("/{id}/notes") @ResponseStatus(HttpStatus.CREATED) @Transactional
  public Map<String,EnquiryNote> addNote(@PathVariable String id,@Valid @RequestBody NoteInput input,Authentication actor) {
    requireEnquiry(id);var note=new EnquiryNote();note.id=UUID.randomUUID().toString();note.enquiryId=id;note.authorId=actor.getName();note.note=input.note().trim();note.createdAt=LocalDateTime.now();return Map.of("note",notes.save(note));
  }

  private Enquiry requireEnquiry(String id) { return enquiries.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Enquiry not found.")); }
  private static void validateStatus(String value) { if(value!=null&&!STATUSES.contains(value)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid enquiry update."); }
  private static String blankNull(String text) { return text==null||text.isBlank()?null:text.trim(); }
  private static String randomHex() { byte[] data=new byte[3];RANDOM.nextBytes(data);return HexFormat.of().withUpperCase().formatHex(data); }
  private static String cell(String value) { String text=value==null?"":value;return "\""+text.replace("\"","\"\"")+"\""; }

  public record EnquiryInput(@NotBlank @Size(min=2,max=120) String name,@NotBlank @Size(max=40) String phone,
      @NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=120) String service,
      @NotBlank @Size(max=4000) String message,@Size(max=80) String source) {}
  public record EnquiryUpdate(String status,@Size(max=4000) String notes,String assignedTo) {}
  public record NoteInput(@NotBlank @Size(max=4000) String note) {}
}
