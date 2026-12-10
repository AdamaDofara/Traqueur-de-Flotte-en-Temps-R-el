package traqueur_flotte.DTO;

public class FlotteDTO {

    private Long id;
    private String nom;
    private Double centreLatitude;
    private Double centreLongitude;
    private Double rayonMetres;
    private Long gestionnaireId;
    private String gestionnairePrenom;
    private String gestionnaireNom;
    // Compteurs de la flotte
    private long nombreVehicules;
    private long nombreVehiculesActifs;

    public FlotteDTO() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNom() {
        return nom;
    }

    public void setNom(String nom) {
        this.nom = nom;
    }

    public Double getCentreLatitude() {
        return centreLatitude;
    }

    public void setCentreLatitude(Double centreLatitude) {
        this.centreLatitude = centreLatitude;
    }

    public Double getCentreLongitude() {
        return centreLongitude;
    }

    public void setCentreLongitude(Double centreLongitude) {
        this.centreLongitude = centreLongitude;
    }

    public Double getRayonMetres() {
        return rayonMetres;
    }

    public void setRayonMetres(Double rayonMetres) {
        this.rayonMetres = rayonMetres;
    }

    public Long getGestionnaireId() {
        return gestionnaireId;
    }

    public void setGestionnaireId(Long gestionnaireId) {
        this.gestionnaireId = gestionnaireId;
    }

    public String getGestionnairePrenom() {
        return gestionnairePrenom;
    }

    public void setGestionnairePrenom(String gestionnairePrenom) {
        this.gestionnairePrenom = gestionnairePrenom;
    }

    public String getGestionnaireNom() {
        return gestionnaireNom;
    }

    public void setGestionnaireNom(String gestionnaireNom) {
        this.gestionnaireNom = gestionnaireNom;
    }

    public long getNombreVehicules() {
        return nombreVehicules;
    }

    public void setNombreVehicules(long nombreVehicules) {
        this.nombreVehicules = nombreVehicules;
    }

    public long getNombreVehiculesActifs() {
        return nombreVehiculesActifs;
    }

    public void setNombreVehiculesActifs(long nombreVehiculesActifs) {
        this.nombreVehiculesActifs = nombreVehiculesActifs;
    }
}
