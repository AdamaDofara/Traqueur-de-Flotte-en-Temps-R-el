import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo, useRef } from 'react'
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { estHorsZone } from '../utils/geo.js'
import styles from './FleetMap.module.css'

// Zone de test par défaut (Compiègne), utilisée quand rien d'autre n'est connu.
const CENTRE_PAR_DEFAUT = [49.4179, 2.8261]
const COULEUR_ZONE = '#1D5FD1'
const COULEUR_ALERTE = '#C2410C'

function iconeVehicule({ horsZone, libelle, principal }) {
  const classes = [styles.marqueur, horsZone ? styles.marqueurAlerte : '', principal ? styles.marqueurPrincipal : '']
    .filter(Boolean)
    .join(' ')
  const etiquette = libelle
    ? `<span class="${[styles.etiquette, horsZone ? styles.etiquetteAlerte : ''].join(' ')}">${echapper(libelle)}</span>`
    : ''
  return L.divIcon({
    className: styles.racineIcone,
    html: `<span class="${classes}"></span>${etiquette}`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

const ICONE_CENTRE = L.divIcon({
  className: styles.racineIcone,
  html: `<span class="${styles.centre}"></span>`,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
})

function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

/** Découpe un trajet en segments « dans la zone » (bleu) et « hors zone » (orange). */
function segmenter(trajet, zone) {
  const segments = []
  let courant = null
  for (const point of trajet) {
    const horsZone = zone ? estHorsZone(point, zone) === true : false
    const latLng = [point.latitude, point.longitude]
    if (!courant || courant.horsZone !== horsZone) {
      const depart = courant ? courant.points[courant.points.length - 1] : null
      courant = { horsZone, points: depart ? [depart, latLng] : [latLng] }
      segments.push(courant)
    } else {
      courant.points.push(latLng)
    }
  }
  return segments.filter((segment) => segment.points.length > 1)
}

/** Cadre la zone (et le véhicule suivi) au premier affichage, puis garde le véhicule suivi visible. */
function AjusterVue({ zone, cible }) {
  const map = useMap()
  const cadre = useRef(false)

  useEffect(() => {
    if (cadre.current) return
    let limites = null
    if (zone) {
      limites = L.latLng(zone.latitude, zone.longitude).toBounds(zone.rayonMetres * 2.2)
    }
    if (cible) {
      const point = L.latLng(cible.latitude, cible.longitude)
      limites = limites ? limites.extend(point) : point.toBounds(1200)
    }
    if (limites) {
      // Sans animation : Leaflet 1.9 termine un zoom animé dans un setTimeout que map.remove()
      // n'annule pas (erreur « _leaflet_pos » si l'on quitte la page juste après l'affichage).
      map.fitBounds(limites, { padding: [16, 16], animate: false })
      cadre.current = true
    }
  }, [map, zone, cible])

  useEffect(() => {
    if (!cible || !cadre.current) return
    const point = L.latLng(cible.latitude, cible.longitude)
    if (!map.getBounds().pad(-0.1).contains(point)) {
      map.panTo(point, { animate: true })
    }
  }, [map, cible])

  return null
}

function ClicCarte({ onClic }) {
  useMapEvents({ click: (e) => onClic?.({ latitude: e.latlng.lat, longitude: e.latlng.lng }) })
  return null
}

/**
 * Carte Leaflet d'une flotte : zone (cercle bleu en pointillés), véhicules et trajets.
 *
 * @param zone        { latitude, longitude, rayonMetres } | null
 * @param vehicules   [{ id, latitude, longitude, horsZone?, libelle?, popup? }]
 * @param trajets     Map<vehiculeId, [{ latitude, longitude, recueA }]> (facultatif)
 * @param suivreId    id du véhicule à garder dans le cadre (facultatif)
 * @param mode        'live' (défaut) | 'edit' : en édition, un clic appelle onClicCarte(position)
 * @param readOnly    désactive les popups et le clic
 * @param hauteur     hauteur CSS de la carte
 * @param label       description pour les lecteurs d'écran
 * @param legende     affiche la légende (dans la zone, hors zone, zone autorisée) en bas à gauche
 * @param children    contenu superposé à la carte (pastilles…)
 */
export default function FleetMap({
  zone = null,
  vehicules = [],
  trajets,
  suivreId,
  mode = 'live',
  readOnly = false,
  onClicCarte,
  hauteur = 240,
  label = 'Carte de la flotte',
  legende = false,
  className,
  children,
}) {
  const cible = vehicules.find((v) => v.id === suivreId) ?? null
  const cibleStable = useMemo(
    () => (cible ? { latitude: cible.latitude, longitude: cible.longitude } : null),
    [cible?.latitude, cible?.longitude], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const zoneStable = useMemo(
    () => zone,
    [zone?.latitude, zone?.longitude, zone?.rayonMetres], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const segments = useMemo(() => {
    if (!trajets) return []
    return [...trajets.entries()].flatMap(([id, trajet]) =>
      segmenter(trajet, zoneStable).map((segment, index) => ({ ...segment, cle: `${id}-${index}` })),
    )
  }, [trajets, zoneStable])

  const centreInitial = zone ? [zone.latitude, zone.longitude] : cible ? [cible.latitude, cible.longitude] : CENTRE_PAR_DEFAUT

  return (
    <div
      className={[styles.conteneur, className].filter(Boolean).join(' ')}
      style={{ height: hauteur }}
      role="region"
      aria-label={label}
    >
      <MapContainer center={centreInitial} zoom={13} className={styles.carte} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {zone && (
          <>
            <Circle
              center={[zone.latitude, zone.longitude]}
              radius={zone.rayonMetres}
              pathOptions={{ color: COULEUR_ZONE, weight: 2, dashArray: '6 6', fillColor: COULEUR_ZONE, fillOpacity: 0.08 }}
              interactive={false}
            />
            <Marker position={[zone.latitude, zone.longitude]} icon={ICONE_CENTRE} interactive={false} keyboard={false} />
          </>
        )}
        {segments.map((segment) => (
          <Polyline
            key={segment.cle}
            positions={segment.points}
            pathOptions={{
              color: segment.horsZone ? COULEUR_ALERTE : COULEUR_ZONE,
              weight: 4,
              opacity: 0.7,
              lineCap: 'round',
              lineJoin: 'round',
            }}
            interactive={false}
          />
        ))}
        {vehicules.map((vehicule) => (
          <Marker
            key={vehicule.id}
            position={[vehicule.latitude, vehicule.longitude]}
            icon={iconeVehicule({
              horsZone: vehicule.horsZone === true,
              libelle: vehicule.libelle,
              principal: vehicule.id === suivreId,
            })}
            title={vehicule.libelle}
            alt={vehicule.libelle ?? 'Véhicule'}
            interactive={!readOnly && !!vehicule.popup}
            keyboard={!readOnly && !!vehicule.popup}
          >
            {!readOnly && vehicule.popup && <Popup>{vehicule.popup}</Popup>}
          </Marker>
        ))}
        <AjusterVue zone={zoneStable} cible={cibleStable} />
        {mode === 'edit' && !readOnly && <ClicCarte onClic={onClicCarte} />}
      </MapContainer>
      {children && <div className={styles.surcouche}>{children}</div>}
      {legende && (
        <ul className={styles.legende} aria-label="Légende de la carte">
          <li>
            <span className={styles.pointLegende} aria-hidden="true" />
            Dans la zone
          </li>
          <li>
            <span className={[styles.pointLegende, styles.pointLegendeAlerte].join(' ')} aria-hidden="true" />
            Hors zone
          </li>
          {zone && (
            <li>
              <span className={styles.zoneLegende} aria-hidden="true" />
              Zone autorisée
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
