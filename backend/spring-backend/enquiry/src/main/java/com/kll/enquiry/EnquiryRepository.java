package com.kll.enquiry;

import java.time.LocalDateTime;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EnquiryRepository extends JpaRepository<Enquiry,String> {
  @Query("""
      select e from Enquiry e where (:status is null or e.status=:status)
      and (:assignedTo is null or e.assignedTo=:assignedTo) and (:service is null or e.service=:service)
      and (:q is null or lower(e.name) like lower(concat('%',:q,'%')) or lower(e.email) like lower(concat('%',:q,'%'))
        or lower(e.phone) like lower(concat('%',:q,'%')) or lower(e.reference) like lower(concat('%',:q,'%')))
      and (:fromDate is null or e.createdAt>=:fromDate) and (:toDate is null or e.createdAt<:toDate)
      order by e.createdAt desc""")
  Page<Enquiry> search(@Param("status") String status,@Param("assignedTo") String assignedTo,@Param("service") String service,
      @Param("q") String q,@Param("fromDate") LocalDateTime fromDate,@Param("toDate") LocalDateTime toDate,Pageable pageable);
}
