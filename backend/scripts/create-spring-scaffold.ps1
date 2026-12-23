$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '..\spring-backend'
New-Item -ItemType Directory -Force -Path $root | Out-Null
$parent = @'
<project xmlns="http://maven.apache.org/POM/4.0.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>
  <parent><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-parent</artifactId><version>4.2.1</version><relativePath/></parent>
  <groupId>com.kll</groupId><artifactId>kll-spring-services</artifactId><version>1.0.0-SNAPSHOT</version><packaging>pom</packaging>
  <modules><module>gateway</module><module>identity</module><module>enquiry</module><module>loan</module><module>emi</module><module>content</module><module>faq</module><module>feedback</module><module>partner</module><module>media</module></modules>
  <properties><java.version>21</java.version><springdoc.version>3.2.1</springdoc.version><maven.compiler.parameters>true</maven.compiler.parameters></properties>
</project>
'@
Set-Content -LiteralPath (Join-Path $root 'pom.xml') -Value $parent -Encoding utf8
$services = @(
  @{Name='gateway'; Port=5100; Db=''},
  @{Name='identity'; Port=5101; Db='kll_identity_db'},
  @{Name='enquiry'; Port=5102; Db='kll_enquiry_db'},
  @{Name='loan'; Port=5103; Db='kll_loan_db'},
  @{Name='emi'; Port=5104; Db='kll_calculator_db'},
  @{Name='content'; Port=5105; Db='kll_content_db'},
  @{Name='faq'; Port=5106; Db='kll_faq_db'},
  @{Name='feedback'; Port=5107; Db='kll_feedback_db'},
  @{Name='partner'; Port=5108; Db='kll_partner_db'},
  @{Name='media'; Port=5109; Db='kll_media_db'}
)
$serviceDependencies = @'
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-webmvc</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-actuator</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-data-jpa</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-validation</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-security</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-flyway</artifactId></dependency>
<dependency><groupId>org.flywaydb</groupId><artifactId>flyway-mysql</artifactId></dependency>
<dependency><groupId>com.mysql</groupId><artifactId>mysql-connector-j</artifactId><scope>runtime</scope></dependency>
<dependency><groupId>org.springdoc</groupId><artifactId>springdoc-openapi-starter-webmvc-ui</artifactId><version>${springdoc.version}</version></dependency>
'@
$gatewayDependencies = @'
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-webmvc</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-actuator</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-security</artifactId></dependency>
<dependency><groupId>org.springdoc</groupId><artifactId>springdoc-openapi-starter-webmvc-ui</artifactId><version>${springdoc.version}</version></dependency>
'@
foreach ($service in $services) {
  $name = $service.Name
  $artifact = "kll-$name-service"
  $module = Join-Path $root $name
  $packagePath = "src\main\java\com\kll\$name"
  New-Item -ItemType Directory -Force -Path (Join-Path $module $packagePath),(Join-Path $module 'src\main\resources'),(Join-Path $module "src\test\java\com\kll\$name") | Out-Null
  $dependencies = if ($name -eq 'gateway') { $gatewayDependencies } else { $serviceDependencies }
  $pom = @'
<project xmlns="http://maven.apache.org/POM/4.0.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>
  <parent><groupId>com.kll</groupId><artifactId>kll-spring-services</artifactId><version>1.0.0-SNAPSHOT</version><relativePath>../pom.xml</relativePath></parent>
  <artifactId>__ARTIFACT__</artifactId>
  <dependencies>__DEPENDENCIES__<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-test</artifactId><scope>test</scope></dependency></dependencies>
  <build><plugins><plugin><groupId>org.springframework.boot</groupId><artifactId>spring-boot-maven-plugin</artifactId></plugin></plugins></build>
</project>
'@
  Set-Content -LiteralPath (Join-Path $module 'pom.xml') -Value $pom.Replace('__ARTIFACT__',$artifact).Replace('__DEPENDENCIES__',$dependencies) -Encoding utf8
  $class = (Get-Culture).TextInfo.ToTitleCase($name) + 'Application'
  $java = @'
package com.kll.__NAME__;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class __CLASS__ {
  public static void main(String[] args) { SpringApplication.run(__CLASS__.class, args); }
}
'@
  Set-Content -LiteralPath (Join-Path $module "$packagePath\$class.java") -Value $java.Replace('__NAME__',$name).Replace('__CLASS__',$class) -Encoding utf8
  if ($name -ne 'gateway') {
    $databaseKey = $service.Db.ToUpperInvariant()
    $properties = @"
server.port=$($service.Port)
spring.application.name=kll-$name-service
management.endpoints.web.exposure.include=health,info
management.endpoint.health.probes.enabled=true
management.health.db.enabled=true
spring.datasource.url=`${${databaseKey}_JDBC_URL:jdbc:mysql://127.0.0.1:3309/$($service.Db)}`
spring.datasource.username=`${${databaseKey}_USER:unconfigured}`
spring.datasource.password=`${${databaseKey}_PASSWORD:unconfigured}`
spring.datasource.hikari.maximum-pool-size=4
spring.jpa.hibernate.ddl-auto=none
spring.jpa.open-in-view=false
spring.flyway.enabled=false
"@
  } else {
    $properties = @"
server.port=$($service.Port)
spring.application.name=kll-gateway-service
management.endpoints.web.exposure.include=health,info
management.endpoint.health.probes.enabled=true
"@
  }
  Set-Content -LiteralPath (Join-Path $module 'src\main\resources\application.properties') -Value $properties -Encoding utf8
  if ($name -ne 'gateway') {
    $security = @'
package com.kll.__NAME__;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {
  @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
    return http.authorizeHttpRequests(a -> a.requestMatchers("/actuator/health/**", "/actuator/info", "/v3/api-docs/**", "/swagger-ui/**").permitAll().anyRequest().authenticated()).httpBasic(Customizer.withDefaults()).build();
  }
}
'@
    Set-Content -LiteralPath (Join-Path $module "$packagePath\SecurityConfig.java") -Value $security.Replace('__NAME__',$name) -Encoding utf8
  }
}
Get-ChildItem -LiteralPath $root -Recurse -File | ForEach-Object {
  $content = [IO.File]::ReadAllText($_.FullName).TrimStart([char]0xFEFF)
  [IO.File]::WriteAllText($_.FullName, $content, [Text.UTF8Encoding]::new($false))
}
