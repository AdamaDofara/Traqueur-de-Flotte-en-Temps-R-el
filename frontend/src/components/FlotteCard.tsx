interface FlotteCardProps {

    nom: string;
    nombreVehicules: number;
    nombreActifs: number;
    nombreAlertes: number;
}

function FlotteCard(props: FlotteCardProps) {

    return (
        <div className="flotte-card">

            <h2>{props.nom}</h2>

            <p>Véhicules : {props.nombreVehicules}</p>
            <p>Actifs : {props.nombreActifs}</p>
            <p>Alertes : {props.nombreAlertes}</p>

            <button>Ouvrir la carte</button>

        </div>
    );
}

export default FlotteCard;