package com.kll.enquiry;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EnquiryNoteRepository extends JpaRepository<EnquiryNote,String> { List<EnquiryNote> findByEnquiryIdOrderByCreatedAtAsc(String enquiryId); }
