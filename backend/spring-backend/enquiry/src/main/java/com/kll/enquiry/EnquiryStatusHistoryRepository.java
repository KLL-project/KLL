package com.kll.enquiry;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EnquiryStatusHistoryRepository extends JpaRepository<EnquiryStatusHistory,String> { List<EnquiryStatusHistory> findByEnquiryIdOrderByCreatedAtAsc(String enquiryId); }
