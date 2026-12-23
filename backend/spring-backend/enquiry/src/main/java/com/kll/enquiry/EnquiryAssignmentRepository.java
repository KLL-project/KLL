package com.kll.enquiry;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EnquiryAssignmentRepository extends JpaRepository<EnquiryAssignment,String> { List<EnquiryAssignment> findByEnquiryIdOrderByAssignedAtAsc(String enquiryId); }
