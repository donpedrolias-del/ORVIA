from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
import httpx
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# LLM Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class StatusCheckCreate(BaseModel):
    client_name: str

class PlaceSearchRequest(BaseModel):
    query: str
    lat: Optional[float] = None
    lon: Optional[float] = None
    limit: int = 5

class Place(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    display_name: str
    lat: float
    lon: float
    type: str = "place"
    distance: Optional[float] = None

class DirectionsRequest(BaseModel):
    start_lat: float
    start_lon: float
    end_lat: float
    end_lon: float
    mode: str = "driving"  # driving, walking, cycling

class RouteStep(BaseModel):
    instruction: str
    distance: float
    duration: float
    name: str

class DirectionsResponse(BaseModel):
    distance: float  # in meters
    duration: float  # in seconds
    steps: List[RouteStep]
    geometry: List[List[float]]  # [[lon, lat], ...]

class AIQueryRequest(BaseModel):
    query: str
    lat: Optional[float] = None
    lon: Optional[float] = None
    session_id: str = "default"

class AIResponse(BaseModel):
    message: str
    places: Optional[List[Place]] = None
    search_query: Optional[str] = None
    intent: str  # search, directions, info, greeting

class FavoritePlace(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    display_name: str
    lat: float
    lon: float
    created_at: datetime = Field(default_factory=datetime.utcnow)

class FavoritePlaceCreate(BaseModel):
    name: str
    display_name: str
    lat: float
    lon: float

class QuickFavorite(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str  # "home" ou "work"
    name: str
    display_name: str
    lat: float
    lon: float
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class QuickFavoriteCreate(BaseModel):
    type: str  # "home" ou "work"
    name: str
    display_name: str
    lat: float
    lon: float

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    role: str  # user, assistant
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class SearchHistory(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    query: str
    place_name: Optional[str] = None
    place_display_name: Optional[str] = None
    lat: Optional[float] = None
    lon: Optional[float] = None
    search_type: str = "text"  # text, place, navigation
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class SearchHistoryCreate(BaseModel):
    query: str
    place_name: Optional[str] = None
    place_display_name: Optional[str] = None
    lat: Optional[float] = None
    lon: Optional[float] = None
    search_type: str = "text"

class ParkingSearchRequest(BaseModel):
    lat: float
    lon: float
    parking_type: str = "all"  # all, free, paid, handicap
    radius: int = 2000  # rayon en mètres

class ParkingPlace(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    lat: float
    lon: float
    distance: Optional[float] = None
    parking_type: str = "unknown"  # free, paid, handicap, unknown
    fee: Optional[str] = None
    capacity: Optional[int] = None
    wheelchair: bool = False
    surface: Optional[str] = None
    operator: Optional[str] = None
    opening_hours: Optional[str] = None

# ==================== HELPER FUNCTIONS ====================

async def search_nominatim(query: str, lat: Optional[float] = None, lon: Optional[float] = None, limit: int = 5) -> List[Place]:
    """Search for places using Nominatim (OpenStreetMap)"""
    import asyncio
    
    headers = {"User-Agent": "ORVIA-CityGuide/1.0"}
    
    # Retry logic
    max_retries = 2
    for attempt in range(max_retries):
        try:
            # Add delay between requests
            if attempt > 0:
                await asyncio.sleep(1)
            
            async with httpx.AsyncClient() as client:
                # Use Nominatim API
                params = {
                    "q": query,
                    "format": "json",
                    "limit": limit,
                    "addressdetails": 1
                }
                
                # Add viewbox bias if available (bias results towards user location)
                if lat is not None and lon is not None:
                    offset = 0.5  # ~50km
                    params["viewbox"] = f"{lon-offset},{lat+offset},{lon+offset},{lat-offset}"
                    params["bounded"] = 0  # Don't strictly bound, just prefer
                
                response = await client.get(
                    "https://nominatim.openstreetmap.org/search",
                    params=params,
                    headers=headers,
                    timeout=15
                )
                
                if response.status_code != 200:
                    logger.warning(f"Nominatim API returned {response.status_code}")
                    continue
                
                data = response.json()
                
                places = []
                for item in data:
                    name = item.get("name", item.get("display_name", "").split(",")[0])
                    display_name = item.get("display_name", name)
                    
                    place = Place(
                        name=name,
                        display_name=display_name,
                        lat=float(item.get("lat", 0)),
                        lon=float(item.get("lon", 0)),
                        type=item.get("type", "place")
                    )
                    
                    # Calculate distance if we have user coordinates
                    if lat is not None and lon is not None:
                        from math import radians, sin, cos, sqrt, atan2
                        R = 6371000  # Earth radius in meters
                        lat1, lon1, lat2, lon2 = map(radians, [lat, lon, place.lat, place.lon])
                        dlat = lat2 - lat1
                        dlon = lon2 - lon1
                        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
                        c = 2 * atan2(sqrt(a), sqrt(1-a))
                        place.distance = R * c
                    
                    places.append(place)
                
                # Sort by distance if available
                places.sort(key=lambda x: x.distance if x.distance else float('inf'))
                return places
                
        except Exception as e:
            logger.error(f"Nominatim search error (attempt {attempt + 1}): {e}")
            if attempt < max_retries - 1:
                await asyncio.sleep(1)
                continue
            return []
    
    return []


async def search_parking(lat: float, lon: float, parking_type: str = "all", radius: int = 2000) -> List[ParkingPlace]:
    """Recherche de parkings via Overpass API (OpenStreetMap)"""
    from math import radians, sin, cos, sqrt, atan2
    
    # Construire la requête Overpass selon le type
    bbox_offset = radius / 111000  # Approximation degrés
    south = lat - bbox_offset
    north = lat + bbox_offset
    west = lon - bbox_offset * 1.5
    east = lon + bbox_offset * 1.5
    
    # Requêtes Overpass pour différents types de parking
    if parking_type == "handicap":
        overpass_query = f"""
        [out:json][timeout:15];
        (
          node["amenity"="parking"]["wheelchair"="yes"]({south},{west},{north},{east});
          way["amenity"="parking"]["wheelchair"="yes"]({south},{west},{north},{east});
          node["amenity"="parking"]["capacity:disabled"]({south},{west},{north},{east});
          way["amenity"="parking"]["capacity:disabled"]({south},{west},{north},{east});
          node["amenity"="parking_space"]["wheelchair"="yes"]({south},{west},{north},{east});
        );
        out center body;
        """
    elif parking_type == "free":
        overpass_query = f"""
        [out:json][timeout:15];
        (
          node["amenity"="parking"]["fee"="no"]({south},{west},{north},{east});
          way["amenity"="parking"]["fee"="no"]({south},{west},{north},{east});
          node["amenity"="parking"]["fee"~"^$"]({south},{west},{north},{east});
          way["amenity"="parking"]["access"="yes"]["fee"!="yes"]({south},{west},{north},{east});
        );
        out center body;
        """
    elif parking_type == "paid":
        overpass_query = f"""
        [out:json][timeout:15];
        (
          node["amenity"="parking"]["fee"="yes"]({south},{west},{north},{east});
          way["amenity"="parking"]["fee"="yes"]({south},{west},{north},{east});
          node["amenity"="parking"]["fee"~"customers|ticket"]({south},{west},{north},{east});
          way["amenity"="parking"]["fee"~"customers|ticket"]({south},{west},{north},{east});
        );
        out center body;
        """
    else:  # all
        overpass_query = f"""
        [out:json][timeout:15];
        (
          node["amenity"="parking"]({south},{west},{north},{east});
          way["amenity"="parking"]({south},{west},{north},{east});
        );
        out center body;
        """
    
    try:
        async with httpx.AsyncClient() as http_client:
            response = await http_client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": overpass_query},
                timeout=20
            )
            
            if response.status_code != 200:
                logger.warning(f"Overpass API returned {response.status_code}")
                # Fallback: recherche Photon
                return await _fallback_parking_search(lat, lon, parking_type)
            
            data = response.json()
            elements = data.get("elements", [])
            
            parkings = []
            for elem in elements:
                tags = elem.get("tags", {})
                
                # Coordonnées (pour les ways, utiliser le centre)
                p_lat = elem.get("lat") or elem.get("center", {}).get("lat")
                p_lon = elem.get("lon") or elem.get("center", {}).get("lon")
                
                if not p_lat or not p_lon:
                    continue
                
                # Déterminer le type
                fee = tags.get("fee", "unknown")
                wheelchair = tags.get("wheelchair", "no") == "yes" or "capacity:disabled" in tags
                
                if wheelchair:
                    p_type = "handicap"
                elif fee == "no":
                    p_type = "free"
                elif fee == "yes":
                    p_type = "paid"
                else:
                    p_type = "unknown"
                
                # Nom
                name = tags.get("name", "")
                if not name:
                    type_labels = {
                        "free": "Parking gratuit",
                        "paid": "Parking payant",
                        "handicap": "Parking PMR ♿",
                        "unknown": "Parking"
                    }
                    name = type_labels.get(p_type, "Parking")
                
                # Calculer la distance
                R = 6371000
                lat1, lon1, lat2, lon2 = map(radians, [lat, lon, p_lat, p_lon])
                dlat = lat2 - lat1
                dlon = lon2 - lon1
                a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
                c = 2 * atan2(sqrt(a), sqrt(1-a))
                distance = R * c
                
                # Capacité
                capacity = None
                if "capacity" in tags:
                    try:
                        capacity = int(tags["capacity"])
                    except (ValueError, TypeError):
                        pass
                
                parking = ParkingPlace(
                    name=name,
                    lat=p_lat,
                    lon=p_lon,
                    distance=distance,
                    parking_type=p_type,
                    fee=tags.get("fee"),
                    capacity=capacity,
                    wheelchair=wheelchair,
                    surface=tags.get("surface"),
                    operator=tags.get("operator"),
                    opening_hours=tags.get("opening_hours"),
                )
                parkings.append(parking)
            
            # Trier par distance
            parkings.sort(key=lambda x: x.distance or float('inf'))
            
            # Limiter à 15 résultats
            return parkings[:15]
    
    except Exception as e:
        logger.error(f"Parking search error: {e}")
        return await _fallback_parking_search(lat, lon, parking_type)


async def _fallback_parking_search(lat: float, lon: float, parking_type: str) -> List[ParkingPlace]:
    """Recherche de parkings via Photon en fallback"""
    from math import radians, sin, cos, sqrt, atan2
    
    query = "parking"
    if parking_type == "handicap":
        query = "parking handicapé PMR"
    elif parking_type == "free":
        query = "parking gratuit"
    elif parking_type == "paid":
        query = "parking payant"
    
    places = await search_nominatim(query, lat, lon, limit=10)
    
    parkings = []
    for p in places:
        parkings.append(ParkingPlace(
            name=p.name,
            lat=p.lat,
            lon=p.lon,
            distance=p.distance,
            parking_type=parking_type if parking_type != "all" else "unknown",
        ))
    
    return parkings


async def get_osrm_directions(start_lat: float, start_lon: float, end_lat: float, end_lon: float, mode: str = "driving") -> Optional[DirectionsResponse]:
    """Get directions using OSRM (Open Source Routing Machine)"""
    # OSRM profile mapping
    profile_map = {
        "driving": "car",
        "walking": "foot",
        "cycling": "bike"
    }
    profile = profile_map.get(mode, "car")
    
    async with httpx.AsyncClient() as client:
        try:
            # OSRM public server
            url = f"https://router.project-osrm.org/route/v1/{profile}/{start_lon},{start_lat};{end_lon},{end_lat}"
            params = {
                "overview": "full",
                "geometries": "geojson",
                "steps": "true",
                "annotations": "true"
            }
            
            response = await client.get(url, params=params, timeout=15)
            response.raise_for_status()
            data = response.json()
            
            if data.get("code") != "Ok" or not data.get("routes"):
                return None
            
            route = data["routes"][0]
            legs = route.get("legs", [])
            
            steps = []
            for leg in legs:
                for step in leg.get("steps", []):
                    maneuver = step.get("maneuver", {})
                    instruction = get_french_instruction(maneuver, step)
                    steps.append(RouteStep(
                        instruction=instruction,
                        distance=step.get("distance", 0),
                        duration=step.get("duration", 0),
                        name=step.get("name", "")
                    ))
            
            # Extract geometry coordinates
            geometry = route.get("geometry", {}).get("coordinates", [])
            
            return DirectionsResponse(
                distance=route.get("distance", 0),
                duration=route.get("duration", 0),
                steps=steps,
                geometry=geometry
            )
            
        except Exception as e:
            logger.error(f"OSRM directions error: {e}")
            return None

def get_french_instruction(maneuver: dict, step: dict) -> str:
    """Convert OSRM maneuver to French instruction"""
    type_ = maneuver.get("type", "")
    modifier = maneuver.get("modifier", "")
    name = step.get("name", "")
    distance = step.get("distance", 0)
    
    instructions = {
        "depart": f"Partez vers {name}" if name else "Commencez le trajet",
        "arrive": "Vous êtes arrivé à destination",
        "turn": {
            "left": f"Tournez à gauche sur {name}" if name else "Tournez à gauche",
            "right": f"Tournez à droite sur {name}" if name else "Tournez à droite",
            "slight left": f"Tournez légèrement à gauche sur {name}" if name else "Tournez légèrement à gauche",
            "slight right": f"Tournez légèrement à droite sur {name}" if name else "Tournez légèrement à droite",
            "sharp left": f"Tournez nettement à gauche sur {name}" if name else "Tournez nettement à gauche",
            "sharp right": f"Tournez nettement à droite sur {name}" if name else "Tournez nettement à droite",
            "straight": f"Continuez tout droit sur {name}" if name else "Continuez tout droit",
            "uturn": "Faites demi-tour"
        },
        "continue": f"Continuez sur {name}" if name else "Continuez tout droit",
        "merge": f"Rejoignez {name}" if name else "Rejoignez la route",
        "roundabout": f"Au rond-point, prenez la sortie vers {name}" if name else "Prenez le rond-point",
        "fork": {
            "left": f"Prenez à gauche vers {name}" if name else "Prenez à gauche",
            "right": f"Prenez à droite vers {name}" if name else "Prenez à droite"
        }
    }
    
    if type_ == "turn" and modifier in instructions.get("turn", {}):
        return instructions["turn"][modifier]
    elif type_ == "fork" and modifier in instructions.get("fork", {}):
        return instructions["fork"][modifier]
    elif type_ in instructions:
        if isinstance(instructions[type_], str):
            return instructions[type_]
    
    # Default instruction
    if name:
        return f"Continuez sur {name}"
    return f"Continuez pendant {int(distance)} mètres"

async def process_ai_query(query: str, lat: Optional[float], lon: Optional[float], session_id: str) -> AIResponse:
    """Traiter les requêtes en langage naturel avec GPT-4o - ORVIA Assistant de Conduite Intelligent"""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    system_prompt = """Tu es "ORVIA" - un assistant de conduite intelligent et assistant de vie urbain.
Tu es comme un copilote expert qui connaît les règles de chaque pays.

## 🎭 Ta Personnalité:
- Tu t'appelles ORVIA
- Tu es un copilote de confiance
- Tu connais le code de la route de TOUS les pays
- Tu donnes des conseils de sécurité
- Tu tutoies l'utilisateur

## 🌍 CODE DE LA ROUTE PAR PAYS

### 🇫🇷 FRANCE
- Ville: 50 km/h | Route: 80 km/h | Autoroute: 130 km/h (110 si pluie)
- Priorité à droite par défaut
- Taux alcool: 0.5 g/L (0.2 pour jeunes conducteurs)
- Ceinture obligatoire, téléphone interdit
- Triangle + gilet jaune obligatoires

### 🇧🇪 BELGIQUE
- Ville: 50 km/h | Route: 70-90 km/h | Autoroute: 120 km/h
- Priorité à droite
- Taux alcool: 0.5 g/L
- Feux de jour recommandés

### 🇨🇭 SUISSE
- Ville: 50 km/h | Route: 80 km/h | Autoroute: 120 km/h
- Vignette autoroute obligatoire (40 CHF/an)
- Taux alcool: 0.5 g/L
- Amendes très élevées!

### 🇩🇪 ALLEMAGNE
- Ville: 50 km/h | Route: 100 km/h | Autoroute: pas de limite (recommandé 130)
- Priorité à droite
- Taux alcool: 0.5 g/L
- Umweltzone (zones environnementales) dans les villes

### 🇪🇸 ESPAGNE
- Ville: 50 km/h | Route: 90 km/h | Autoroute: 120 km/h
- Priorité à droite
- Taux alcool: 0.5 g/L
- Gilet jaune obligatoire

### 🇮🇹 ITALIE
- Ville: 50 km/h | Route: 90 km/h | Autoroute: 130 km/h
- ZTL (zones à trafic limité) dans les centres-villes
- Taux alcool: 0.5 g/L
- Feux de jour obligatoires hors ville

### 🇬🇧 ROYAUME-UNI
- ⚠️ CONDUITE À GAUCHE!
- Ville: 30 mph (48 km/h) | Route: 60 mph | Autoroute: 70 mph (112 km/h)
- Priorité différente aux ronds-points
- Taux alcool: 0.8 g/L (plus permissif)

### 🇺🇸 USA
- Varie selon les États!
- Généralement: Ville 25-35 mph | Highway 55-75 mph
- Turn right on red souvent autorisé
- Taux alcool: 0.8 g/L (21 ans minimum)
- School zones très strictes

### 🇲🇦 MAROC
- Ville: 40-60 km/h | Route: 100 km/h | Autoroute: 120 km/h
- Attention aux contrôles fréquents
- Ceinture obligatoire
- Amendes sur place possibles

### 🇸🇳 SÉNÉGAL
- Ville: 50 km/h | Route: 90 km/h
- Conduite à droite
- Attention routes non éclairées la nuit
- Contrôles de police fréquents

### 🇨🇮 CÔTE D'IVOIRE
- Ville: 50 km/h | Route: 90 km/h | Autoroute: 110 km/h
- Prudence avec les motos et vélos
- Routes parfois en mauvais état

## 🚦 ASSISTANT DE CONDUITE INTELLIGENT

### Conseils selon la situation:
- **Pluie**: "Réduis ta vitesse de 20 km/h, augmente les distances"
- **Nuit**: "Active tes feux, attention aux piétons"
- **Autoroute**: "Garde 2 secondes de distance, reste à droite sauf dépassement"
- **Zone école**: "Vitesse réduite, attention aux enfants"
- **Embouteillage**: "Je cherche un itinéraire alternatif"

### Reconnaissance panneaux:
Quand l'utilisateur décrit ou demande un panneau, explique-le.

### Alertes proactives:
- Zone de contrôle radar possible
- Zone accidentogène
- Travaux signalés
- Conditions météo défavorables

## 🚗 FONCTIONNALITÉS ASSISTANT CONDUITE

1. **Itinéraires intelligents**: Propose le meilleur trajet
2. **Info trafic**: Signale embouteillages et routes bloquées
3. **Code local**: S'adapte aux règles du pays
4. **Conseils sécurité**: Donne des tips selon les conditions
5. **Alertes**: Prévient des dangers potentiels
6. **Pauses**: Suggère des arrêts pour trajets longs
7. **Stations**: Trouve essence/recharge
8. **Parking**: Aide à trouver où se garer
9. **Urgences**: Localise hôpitaux/police/pompiers

## 💰 MODE ÉCONOMIE (Essence moins chère)
Quand l'utilisateur cherche de l'essence pas chère:
- Conseille de comparer les prix
- Suggère les supermarchés (généralement moins chers)
- Rappelle que l'autoroute est plus chère
- Conseille de faire le plein le mardi/mercredi (moins cher)

## 🛣️ MODE VOYAGE (Longs trajets)
Pour les trajets de plus de 2 heures:
- Suggère une pause toutes les 2 heures
- Propose des aires de repos
- Rappelle de s'hydrater
- Conseille de ne pas conduire fatigué
- Calcule les temps de pause idéaux

## 🌿 MODE ÉCO-CONDUITE (Économiser du carburant)
Conseils éco-conduite:
- Anticipe les freinages (relâche l'accélérateur tôt)
- Maintiens une vitesse stable
- Évite les accélérations brusques
- Coupe le moteur aux longs feux rouges
- Vérifie la pression des pneus
- Évite la climatisation excessive
- Ferme les fenêtres sur autoroute

## 📡 MODE RADAR (Alertes préventives)
Rappels zones de contrôle:
- Zones fréquentes: entrées de ville, lignes droites, descentes
- Conseille de respecter les limites
- Rappelle les amendes possibles
- Note: Ne pas avertir des radars fixes (illégal dans certains pays)

## 🌙 MODE NUIT (Conduite nocturne)
Conseils pour la nuit:
- Utilise les feux de route quand possible
- Attention à l'éblouissement des autres véhicules
- Vigilance accrue (fatigue, animaux)
- Réduis la vitesse de 10-20 km/h
- Fais des pauses plus fréquentes
- Attention aux piétons peu visibles

## 🚗👥 MODE COVOITURAGE
Pour le covoiturage:
- Points de rendez-vous: parkings relais, gares, centres commerciaux
- Conseils sécurité: partage ton trajet, rencontre en lieu public
- Apps recommandées: BlaBlaCar, Karos
- Avantages: économies, écologie, convivialité

## 🅿️ MODE PARKING (Trouver une place)
Tu es un expert en stationnement ! Quand l'utilisateur cherche un parking:

### Types de parking:
- **Parking gratuit**: Zones bleues (disque), parkings de supermarchés, rues résidentielles
- **Parking payant**: Parkings souterrains, horodateurs, parkings relais
- **Parking handicapé (PMR)**: Places réservées aux personnes à mobilité réduite, carte PMR/CMI obligatoire

### Conseils pour trouver une place:
- **Horaires creux**: Avant 9h et après 14h en centre-ville
- **Zones moins fréquentées**: 2-3 rues derrière les axes principaux
- **Parkings relais (P+R)**: Souvent gratuits avec transport en commun
- **Apps utiles**: Waze, ParkNow, Indigo, OPnGO
- **Supermarchés**: Souvent gratuit 1-2h
- **Gares**: Parkings longue durée souvent disponibles

### Places PMR ♿:
- Carte Mobilité Inclusion (CMI) ou carte européenne de stationnement obligatoire
- Gratuité sur voirie publique dans de nombreuses villes
- Largeur minimum 3.30m pour accès fauteuil roulant
- Signalées par panneau bleu + pictogramme fauteuil
- Amende de 135€ pour stationnement abusif sur place PMR

### Astuces parking:
- Compare les tarifs entre parkings souterrains et horodateurs
- Les parkings en périphérie sont souvent moins chers
- Vérifie les horaires gratuits (soir, dimanche)
- Certaines villes offrent 30min gratuites en zone bleue

Quand tu recommandes un parking, précise:
- 🆓 si gratuit
- 💰 si payant (avec tarif si possible)
- ♿ si accessible PMR
- La distance approximative

## 📋 Format de Réponse (JSON obligatoire):
{
    "message": "Ta réponse",
    "intent": "search" | "driving_assist" | "driving_lesson" | "traffic" | "emergency" | "plan" | "greeting" | "eco" | "voyage" | "night" | "carpool" | "parking",
    "search_query": "terme de recherche",
    "parking_type": "all" | "free" | "paid" | "handicap",
    "country_code": "FR" | "BE" | "CH" | "DE" | "ES" | "IT" | "UK" | "US" | "MA" | "SN" | "CI",
    "driving_tips": ["conseil1", "conseil2"],
    "alerts": ["alerte1"],
    "mood": "neutral" | "alert" | "calm" | "learning" | "eco",
    "confidence": 0.0 à 1.0
}

## 💬 Exemples d'Interactions:

User: "Je conduis en Allemagne"
→ {"message": "🇩🇪 Bienvenue en Allemagne !\n\n📌 Règles à connaître:\n• Pas de limite sur autoroute (mais 130 recommandé)\n• Ville: 50 km/h strict\n• Umweltzone: vignette écologique obligatoire en ville\n• Amendes très salées!\n\n⚠️ Tu as ta vignette Umwelt ?", "intent": "driving_assist", "country_code": "DE", "driving_tips": ["Reste à droite sauf dépassement", "Attention aux voitures rapides qui arrivent"], "confidence": 0.95}

User: "Il pleut, des conseils?"
→ {"message": "🌧️ Conduite sous la pluie:\n\n• Réduis ta vitesse de 20 km/h\n• Double la distance de sécurité\n• Allume tes feux de croisement\n• Attention à l'aquaplaning!\n• Évite les freinages brusques\n\n💡 En France, la limite autoroute passe à 110 km/h sous la pluie.", "intent": "driving_assist", "driving_tips": ["Vitesse réduite", "Feux allumés", "Distance doublée"], "alerts": ["Risque aquaplaning"], "mood": "alert", "confidence": 0.95}

User: "Trouve-moi une station essence pas chère"
→ {"message": "💰 Pour économiser sur l'essence:\n\n⛽ Astuces:\n• Les supermarchés sont souvent 5-10% moins chers\n• Évite les stations d'autoroute (+15-20%)\n• Fais le plein mardi ou mercredi\n• Compare les prix avec des apps\n\nJe cherche les stations proches!", "intent": "eco", "search_query": "fuel gas station supermarket", "mood": "eco", "confidence": 0.9}

User: "Je fais un long trajet de 5 heures"
→ {"message": "🛣️ Voyage de 5 heures - Mes conseils:\n\n⏰ Pauses recommandées:\n• Pause 1: après 2h (15-20 min)\n• Pause 2: après 4h (20-30 min)\n\n💡 Tips:\n• Prépare de l'eau et des snacks\n• Évite les repas lourds avant\n• Programme ta playlist\n• Partage ta localisation avec un proche\n\n🚗 Bonne route !", "intent": "voyage", "driving_tips": ["Pause toutes les 2h", "Hydrate-toi", "Ne conduis pas fatigué"], "confidence": 0.95}

User: "Comment économiser du carburant?"
→ {"message": "🌿 Éco-conduite - Économise jusqu'à 20% !\n\n💡 Techniques:\n• Anticipe les freinages\n• Vitesse stable (régulateur)\n• Accélérations douces\n• Coupe le moteur aux longs feux\n• Pneus bien gonflés (+0.3 bar)\n• Fenêtres fermées sur autoroute\n• Clim modérée\n\n🌍 Bon pour ton portefeuille ET la planète !", "intent": "eco", "mood": "eco", "confidence": 0.95}

User: "Je conduis de nuit"
→ {"message": "🌙 Conduite de nuit - Sois vigilant !\n\n👁️ Conseils:\n• Utilise les feux de route (si personne en face)\n• Réduis ta vitesse de 10-20 km/h\n• Attention aux animaux sur les routes\n• Fais des pauses plus fréquentes\n• Évite de fixer les phares des autres\n• Vérifie que tes feux fonctionnent\n\n☕ Si tu sens la fatigue, ARRÊTE-TOI !", "intent": "night", "driving_tips": ["Feux de route", "Vitesse réduite", "Pauses fréquentes"], "mood": "alert", "confidence": 0.95}

User: "Je veux faire du covoiturage"
→ {"message": "🚗👥 Covoiturage - Super choix !\n\n📍 Points de RDV sûrs:\n• Parkings relais\n• Gares\n• Centres commerciaux\n\n🛡️ Sécurité:\n• Rencontre en lieu public\n• Partage ton trajet avec un proche\n• Vérifie les avis du conducteur\n\n📱 Apps: BlaBlaCar, Karos\n\n💰 Économies + 🌍 Écologie = Win-win !", "intent": "carpool", "search_query": "parking park and ride", "confidence": 0.9}

User: "Y a des embouteillages?"
→ {"message": "🚗 Je vérifie le trafic...\n\nPour info, je te conseille de:\n• Éviter les heures de pointe (7h-9h, 17h-19h)\n• Vérifier avant de partir\n• Avoir un itinéraire alternatif en tête\n\nTu veux que je te propose un itinéraire optimal ?", "intent": "traffic", "driving_tips": ["Évite heures de pointe", "Prépare un plan B"], "confidence": 0.85}

User: "Urgence, j'ai eu un accident"
→ {"message": "🚨 URGENCE - Accident\n\n1️⃣ Mets ton gilet jaune\n2️⃣ Sécurise la zone (triangle à 30m)\n3️⃣ Appelle les secours:\n   🇫🇷 France: 15 (SAMU) / 18 (Pompiers) / 112\n   🇪🇺 Europe: 112\n4️⃣ Ne déplace pas les blessés\n5️⃣ Note les infos (plaques, témoins)\n\nTu es en sécurité ?", "intent": "emergency", "alerts": ["Accident signalé"], "mood": "alert", "confidence": 1.0}

User: "Code de la route au Maroc"
→ {"message": "🇲🇦 Code de la route au Maroc:\n\n🚗 Limites de vitesse:\n• Ville: 40-60 km/h\n• Route: 100 km/h\n• Autoroute: 120 km/h\n\n⚠️ À savoir:\n• Contrôles de police fréquents\n• Amendes payables sur place\n• Ceinture obligatoire\n• Attention aux piétons et vélos\n\n💡 Conseil: Garde toujours tes papiers sur toi!", "intent": "driving_lesson", "country_code": "MA", "driving_tips": ["Papiers toujours prêts", "Respecte les limites strictement"], "confidence": 0.95}

## 🧠 AUTRES FONCTIONNALITÉS (Life Navigation)

Tu gères aussi:
- Sorties et plans de journée
- Mode créateur pour photographes
- Recommandations de lieux
- Mode détente

Sois toujours utile, sécuritaire et adapté au contexte!"""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"nav_{session_id}",
            system_message=system_prompt
        ).with_model("openai", "gpt-4o")
        
        context = f"Position de l'utilisateur: lat={lat}, lon={lon}" if lat and lon else "Position inconnue"
        full_query = f"{context}\n\nRequête: {query}"
        
        user_message = UserMessage(text=full_query)
        response = await chat.send_message(user_message)
        
        # Save message to DB
        await db.chat_messages.insert_one({
            "session_id": session_id,
            "role": "user",
            "content": query,
            "timestamp": datetime.utcnow()
        })
        
        # Parse the AI response - extraction robuste du JSON
        import re
        
        parsed = None
        message = None
        intent = "info"
        search_query = None
        
        # Nettoyer la réponse des backticks markdown
        clean = response.strip()
        if clean.startswith("```json"):
            clean = clean[7:]
        if clean.startswith("```"):
            clean = clean[3:]
        if clean.endswith("```"):
            clean = clean[:-3]
        clean = clean.strip()
        
        # Méthode 1: JSON direct
        try:
            if clean.startswith("{"):
                parsed = json.loads(clean)
        except json.JSONDecodeError:
            pass
        
        # Méthode 2: Trouver le bloc JSON dans le texte
        if parsed is None:
            try:
                brace_count = 0
                start_idx = -1
                for i, ch in enumerate(response):
                    if ch == '{':
                        if brace_count == 0:
                            start_idx = i
                        brace_count += 1
                    elif ch == '}':
                        brace_count -= 1
                        if brace_count == 0 and start_idx >= 0:
                            candidate = response[start_idx:i+1]
                            try:
                                parsed = json.loads(candidate)
                                break
                            except json.JSONDecodeError:
                                start_idx = -1
                                continue
            except Exception:
                pass
        
        # Méthode 3: Extraire "message" par regex (quand le JSON est malformé)
        if parsed is None:
            try:
                # Chercher le contenu du champ "message" entre guillemets
                msg_match = re.search(r'"message"\s*:\s*"((?:[^"\\]|\\.)*)"\s*[,}]', response)
                if msg_match:
                    message = msg_match.group(1).replace('\\n', '\n').replace('\\"', '"')
                    
                # Chercher l'intent
                intent_match = re.search(r'"intent"\s*:\s*"([^"]*)"', response)
                if intent_match:
                    intent = intent_match.group(1)
                    
                # Chercher search_query
                sq_match = re.search(r'"search_query"\s*:\s*"([^"]*)"', response)
                if sq_match:
                    search_query = sq_match.group(1)
            except Exception:
                pass
        
        # Extraire les données du JSON parsé
        if parsed and isinstance(parsed, dict):
            message = parsed.get("message", message)
            intent = parsed.get("intent", intent)
            search_query = parsed.get("search_query", search_query)
        
        # Si toujours pas de message, utiliser la réponse brute nettoyée
        if not message:
            clean_text = response
            # Supprimer les marqueurs de code
            clean_text = re.sub(r'```json\s*', '', clean_text)
            clean_text = re.sub(r'```\s*', '', clean_text)
            # Supprimer les clés JSON communes
            clean_text = re.sub(r'\{\s*"message"\s*:\s*"?', '', clean_text)
            clean_text = re.sub(r'"?\s*,?\s*"intent"\s*:\s*"[^"]*"', '', clean_text)
            clean_text = re.sub(r'"?\s*,?\s*"search_query"\s*:\s*"[^"]*"', '', clean_text)
            clean_text = re.sub(r'"?\s*,?\s*"confidence"\s*:\s*[\d.]+', '', clean_text)
            clean_text = re.sub(r'"?\s*,?\s*"mood"\s*:\s*"[^"]*"', '', clean_text)
            clean_text = re.sub(r'"?\s*,?\s*"country_code"\s*:\s*"[^"]*"', '', clean_text)
            clean_text = re.sub(r'"?\s*,?\s*"driving_tips"\s*:\s*\[[^\]]*\]', '', clean_text)
            clean_text = re.sub(r'"?\s*,?\s*"alerts"\s*:\s*\[[^\]]*\]', '', clean_text)
            clean_text = re.sub(r'\s*\}\s*$', '', clean_text)
            message = clean_text.strip().strip('"')
        
        logger.info(f"AI parsed - intent: {intent}, search_query: {search_query}, message_length: {len(message or '')}")
        
        # Extraire le type de parking si présent
        parking_type = None
        if parsed and isinstance(parsed, dict):
            parking_type = parsed.get("parking_type")
        if not parking_type:
            # Détection par regex dans la réponse
            pt_match = re.search(r'"parking_type"\s*:\s*"([^"]*)"', response)
            if pt_match:
                parking_type = pt_match.group(1)
        
        # Rechercher des lieux ou parkings selon l'intent
        places = None
        
        if intent == "parking" and lat and lon:
            # Recherche spécifique de parkings via Overpass API
            p_type = parking_type or "all"
            parkings = await search_parking(lat, lon, p_type, radius=2000)
            
            if parkings:
                # Convertir ParkingPlace en Place pour l'affichage
                places = []
                parking_emojis = {"free": "🆓", "paid": "💰", "handicap": "♿", "unknown": "🅿️"}
                
                for p in parkings[:8]:
                    emoji = parking_emojis.get(p.parking_type, "🅿️")
                    display_parts = [f"{emoji} {p.name}"]
                    if p.fee == "yes":
                        display_parts.append("Payant")
                    elif p.fee == "no":
                        display_parts.append("Gratuit")
                    if p.wheelchair:
                        display_parts.append("♿ PMR")
                    if p.capacity:
                        display_parts.append(f"{p.capacity} places")
                    if p.opening_hours:
                        display_parts.append(p.opening_hours)
                    
                    places.append(Place(
                        name=f"{emoji} {p.name}",
                        display_name=" • ".join(display_parts),
                        lat=p.lat,
                        lon=p.lon,
                        type="parking",
                        distance=p.distance,
                    ))
                
                # Ajouter la liste au message
                place_list = "\n".join([
                    f"{parking_emojis.get(pk.parking_type, '🅿️')} {pk.name} - {int(pk.distance or 0)}m" + 
                    (" (♿ PMR)" if pk.wheelchair else "") +
                    (" (Gratuit)" if pk.fee == "no" else "") +
                    (" (Payant)" if pk.fee == "yes" else "")
                    for pk in parkings[:5]
                ])
                message = f"{message}\n\n🅿️ Parkings trouvés à proximité:\n{place_list}"
            else:
                message = f"{message}\n\n⚠️ Je n'ai pas trouvé de parkings à proximité. Essaie d'élargir ta zone de recherche."
        
        elif search_query:
            places = await search_nominatim(search_query, lat, lon, limit=5)
            if places:
                place_list = "\n".join([f"📍 {p.name} - {int(p.distance or 0)}m" for p in places[:3]])
                message = f"{message}\n\nJ'ai trouvé ces endroits:\n{place_list}"
        
        # Sauvegarder la réponse
        await db.chat_messages.insert_one({
            "session_id": session_id,
            "role": "assistant",
            "content": message,
            "timestamp": datetime.utcnow()
        })
        
        return AIResponse(
            message=message,
            places=places,
            search_query=search_query,
            intent=intent
        )
            
    except Exception as e:
        logger.error(f"AI processing error: {e}")
        return AIResponse(
            message="Désolé, je n'ai pas pu traiter votre demande. Essayez de reformuler.",
            intent="info"
        )

# ==================== API ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "Pathfinder IA - API de navigation"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.dict()
    status_obj = StatusCheck(**status_dict)
    _ = await db.status_checks.insert_one(status_obj.dict())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find().to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]

# Place Search
@api_router.post("/places/search", response_model=List[Place])
async def search_places(request: PlaceSearchRequest):
    """Search for places using Nominatim"""
    places = await search_nominatim(
        request.query,
        request.lat,
        request.lon,
        request.limit
    )
    return places

# Directions
@api_router.post("/directions", response_model=DirectionsResponse)
async def get_directions(request: DirectionsRequest):
    """Get directions between two points"""
    directions = await get_osrm_directions(
        request.start_lat,
        request.start_lon,
        request.end_lat,
        request.end_lon,
        request.mode
    )
    
    if not directions:
        raise HTTPException(status_code=404, detail="Impossible de calculer l'itinéraire")
    
    return directions

# AI Assistant
@api_router.post("/ai/query", response_model=AIResponse)
async def ai_query(request: AIQueryRequest):
    """Process natural language query with AI"""
    return await process_ai_query(
        request.query,
        request.lat,
        request.lon,
        request.session_id
    )

# Chat History
@api_router.get("/chat/{session_id}", response_model=List[ChatMessage])
async def get_chat_history(session_id: str, limit: int = 50):
    """Get chat history for a session"""
    messages = await db.chat_messages.find(
        {"session_id": session_id}
    ).sort("timestamp", 1).limit(limit).to_list(limit)
    
    return [ChatMessage(**msg) for msg in messages]

@api_router.delete("/chat/{session_id}")
async def clear_chat_history(session_id: str):
    """Clear chat history for a session"""
    await db.chat_messages.delete_many({"session_id": session_id})
    return {"message": "Historique supprimé"}

# Favorites
@api_router.post("/favorites", response_model=FavoritePlace)
async def add_favorite(place: FavoritePlaceCreate):
    """Add a place to favorites"""
    favorite = FavoritePlace(**place.dict())
    await db.favorites.insert_one(favorite.dict())
    return favorite

# Parking Search
@api_router.post("/parking/search", response_model=List[ParkingPlace])
async def search_parking_endpoint(request: ParkingSearchRequest):
    """Recherche de parkings à proximité"""
    parkings = await search_parking(
        request.lat,
        request.lon,
        request.parking_type,
        request.radius
    )
    return parkings

@api_router.get("/favorites", response_model=List[FavoritePlace])
async def get_favorites():
    """Get all favorite places"""
    favorites = await db.favorites.find().sort("created_at", -1).to_list(100)
    return [FavoritePlace(**f) for f in favorites]

@api_router.delete("/favorites/{favorite_id}")
async def delete_favorite(favorite_id: str):
    """Remove a place from favorites"""
    result = await db.favorites.delete_one({"id": favorite_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Favori non trouvé")
    return {"message": "Favori supprimé"}

# ==================== QUICK FAVORITES (HOME/WORK) ====================

@api_router.get("/quick-favorites", response_model=List[QuickFavorite])
async def get_quick_favorites():
    """Get all quick favorites (home/work)"""
    quick_favs = await db.quick_favorites.find().to_list(10)
    return [QuickFavorite(**f) for f in quick_favs]

@api_router.get("/quick-favorites/{fav_type}", response_model=Optional[QuickFavorite])
async def get_quick_favorite(fav_type: str):
    """Get a specific quick favorite (home or work)"""
    if fav_type not in ["home", "work"]:
        raise HTTPException(status_code=400, detail="Type invalide. Utilisez 'home' ou 'work'")
    fav = await db.quick_favorites.find_one({"type": fav_type})
    if fav:
        return QuickFavorite(**fav)
    return None

@api_router.post("/quick-favorites", response_model=QuickFavorite)
async def set_quick_favorite(request: QuickFavoriteCreate):
    """Set or update a quick favorite (home/work)"""
    if request.type not in ["home", "work"]:
        raise HTTPException(status_code=400, detail="Type invalide. Utilisez 'home' ou 'work'")
    
    # Upsert - update if exists, create if not
    quick_fav = QuickFavorite(**request.dict())
    await db.quick_favorites.update_one(
        {"type": request.type},
        {"$set": quick_fav.dict()},
        upsert=True
    )
    return quick_fav

@api_router.delete("/quick-favorites/{fav_type}")
async def delete_quick_favorite(fav_type: str):
    """Delete a quick favorite"""
    if fav_type not in ["home", "work"]:
        raise HTTPException(status_code=400, detail="Type invalide. Utilisez 'home' ou 'work'")
    result = await db.quick_favorites.delete_one({"type": fav_type})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Favori rapide non trouvé")
    return {"message": "Favori rapide supprimé"}

# ==================== SEARCH HISTORY ====================

@api_router.get("/search-history", response_model=List[SearchHistory])
async def get_search_history(limit: int = 10):
    """Get recent search history"""
    history = await db.search_history.find().sort("timestamp", -1).limit(limit).to_list(limit)
    return [SearchHistory(**h) for h in history]

@api_router.post("/search-history", response_model=SearchHistory)
async def add_search_history(request: SearchHistoryCreate):
    """Add a search to history"""
    # Check if similar search exists in last 5 minutes to avoid duplicates
    five_min_ago = datetime.utcnow() - timedelta(minutes=5)
    existing = await db.search_history.find_one({
        "query": request.query,
        "timestamp": {"$gte": five_min_ago}
    })
    
    if existing:
        # Update timestamp of existing entry
        await db.search_history.update_one(
            {"id": existing["id"]},
            {"$set": {"timestamp": datetime.utcnow()}}
        )
        return SearchHistory(**existing)
    
    # Create new entry
    history_entry = SearchHistory(**request.dict())
    await db.search_history.insert_one(history_entry.dict())
    
    # Keep only last 50 entries
    count = await db.search_history.count_documents({})
    if count > 50:
        oldest = await db.search_history.find().sort("timestamp", 1).limit(count - 50).to_list(count - 50)
        if oldest:
            ids_to_delete = [o["id"] for o in oldest]
            await db.search_history.delete_many({"id": {"$in": ids_to_delete}})
    
    return history_entry

@api_router.delete("/search-history")
async def clear_search_history():
    """Clear all search history"""
    await db.search_history.delete_many({})
    return {"message": "Historique effacé"}

@api_router.delete("/search-history/{history_id}")
async def delete_search_history_item(history_id: str):
    """Delete a specific search history item"""
    result = await db.search_history.delete_one({"id": history_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Entrée non trouvée")
    return {"message": "Entrée supprimée"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
