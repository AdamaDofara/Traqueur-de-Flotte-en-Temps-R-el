import FlotteCard from "./components/FlotteCard";

function App() {

    return (
        <div>
            <h1>Mes flottes</h1>

            <FlotteCard
                nom="Livraisons Compiègne"
                nombreVehicules={6}
                nombreActifs={5}
                nombreAlertes={3}
            />

            <FlotteCard
                nom="Navettes Oise"
                nombreVehicules={4}
                nombreActifs={3}
                nombreAlertes={0}
            />
        </div>
    );
}

export default App;