package traqueur_flotte.DTO;

import traqueur_flotte.model.TypeVehicule;

public class VehiculeDTO {

    private Long id;
    private String immatriculation;
    private TypeVehicule type;
    private boolean actif;
    // Conducteur associé (null si aucun)
    private Long conducteurId;
    private String conducteurPrenom;
    private String conducteurNom;

    public VehiculeDTO() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getImmatriculation() {
        return immatriculation;
    }

    public void setImmatriculation(String immatriculation) {
        this.immatriculation = immatriculation;
    }

    public TypeVehicule getType() {
        return type;
    }

    public void setType(TypeVehicule type) {
        this.type = type;
    }

    public boolean getActif() {
        return actif;
    }

    public void setActif(boolean actif) {
        this.actif = actif;
    }

    public Long getConducteurId() {
        return conducteurId;
    }

    public void setConducteurId(Long conducteurId) {
        this.conducteurId = conducteurId;
    }

    public String getConducteurPrenom() {
        return conducteurPrenom;
    }

    public void setConducteurPrenom(String conducteurPrenom) {
        this.conducteurPrenom = conducteurPrenom;
    }

    public String getConducteurNom() {
        return conducteurNom;
    }

    public void setConducteurNom(String conducteurNom) {
        this.conducteurNom = conducteurNom;
    }
}
