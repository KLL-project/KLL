# KLL Microservices Architecture

## Runtime topology

```mermaid
flowchart LR
  Browser[React frontend] --> Nginx
  Nginx --> Gateway[Spring API Gateway :5100]
  Gateway --> Identity[Identity :5101]
  Gateway --> Enquiry[Enquiry :5102]
  Gateway --> Loan[Loan :5103]
  Gateway --> EMI[EMI :5104]
  Gateway --> Content[Content :5105]
  Gateway --> FAQ[FAQ :5106]
  Gateway --> Feedback[Feedback :5107]
  Gateway --> Partner[Partner :5108]
  Gateway --> Media[Media :5109]
  Identity --> DB1[(Identity schema)]
  Enquiry --> DB2[(Enquiry schema)]
  Loan --> DB3[(Loan schema)]
  EMI --> DB4[(Calculator schema)]
  Content --> DB5[(Content schema)]
  FAQ --> DB6[(FAQ schema)]
  Feedback --> DB7[(Feedback schema)]
  Partner --> DB8[(Partner schema)]
  Media --> DB9[(Media schema)]
```

The React frontend is a Vite application. Node/npm is required only to build and develop that frontend. All API services are Java 21 Spring Boot applications.

## Services

The gateway runs on loopback port 5100. Identity, Enquiry, Loan, EMI, Content, FAQ, Feedback, Partner and Media run on loopback ports 5101–5109. Each domain service owns one KLL MySQL schema, and Flyway migrations are stored in that module. The Nginx public entry serves `frontend/dist` and proxies `/api/` to the gateway; domain service ports remain private.

## Operations

Use `backend/spring-backend/start-services.sh` for foreground service startup or install the example systemd unit under `deployment/systemd/`. Root PowerShell start/stop/restart/health scripts delegate to Spring scripts. Do not launch a second API server.

## Validation boundaries

React and Java builds passed locally. Final Java packaging skipped tests; prior unit and browser evidence does not replace staging validation of the current API gateway, MySQL migration behavior, authorization matrix, data persistence, responsive pages, production storage or rollback. No production cutover was performed.
