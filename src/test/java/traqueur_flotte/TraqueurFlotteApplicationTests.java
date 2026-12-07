package traqueur_flotte;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

// Base H2 en mémoire, comme les autres tests : le chargement du contexte
// ne dépend pas d'un MySQL lancé sur la machine.
@SpringBootTest(
		properties = {
				"spring.datasource.url=jdbc:h2:mem:context-test;DB_CLOSE_DELAY=-1",
				"spring.datasource.driver-class-name=org.h2.Driver",
				"spring.datasource.username=sa",
				"spring.datasource.password=",
				"spring.jpa.hibernate.ddl-auto=create-drop",
				"spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
				"spring.jpa.show-sql=false",
				"JWT_SECRET=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="
		}
)
class TraqueurFlotteApplicationTests {

	@Test
	void contextLoads() {
	}

}
