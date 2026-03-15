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
from datetime import datetime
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

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    session_id: str
    role: str  # user, assistant
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

# ==================== HELPER FUNCTIONS ====================

async def search_nominatim(query: str, lat: Optional[float] = None, lon: Optional[float] = None, limit: int = 5) -> List[Place]:
    """Search for places using Photon (Komoot) - more permissive than Nominatim"""
    import asyncio
    
    headers = {"User-Agent": "PathfinderIA/1.0"}
    
    # Retry logic
    max_retries = 2
    for attempt in range(max_retries):
        try:
            # Add delay between requests
            if attempt > 0:
                await asyncio.sleep(1)
            
            async with httpx.AsyncClient() as client:
                # Use Photon API (Komoot) - more permissive
                params = {
                    "q": query,
                    "limit": limit,
                    "lang": "fr"
                }
                
                # Add location bias if available
                if lat is not None and lon is not None:
                    params["lat"] = lat
                    params["lon"] = lon
                
                response = await client.get(
                    "https://photon.komoot.io/api/",
                    params=params,
                    headers=headers,
                    timeout=15
                )
                
                if response.status_code != 200:
                    logger.warning(f"Photon API returned {response.status_code}")
                    continue
                
                data = response.json()
                features = data.get("features", [])
                
                places = []
                for f in features:
                    props = f.get("properties", {})
                    coords = f.get("geometry", {}).get("coordinates", [0, 0])
                    
                    # Build display name
                    name = props.get("name", props.get("street", "Lieu inconnu"))
                    city = props.get("city", props.get("locality", ""))
                    country = props.get("country", "")
                    display_parts = [name]
                    if city:
                        display_parts.append(city)
                    if country:
                        display_parts.append(country)
                    display_name = ", ".join(display_parts)
                    
                    place = Place(
                        name=name,
                        display_name=display_name,
                        lat=coords[1],  # GeoJSON is [lon, lat]
                        lon=coords[0],
                        type=props.get("osm_value", "place")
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
            logger.error(f"Photon search error (attempt {attempt + 1}): {e}")
            if attempt < max_retries - 1:
                await asyncio.sleep(1)
                continue
            return []
    
    return []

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
    """Traiter les requêtes en langage naturel avec GPT-4o - ORVIA Guide"""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    system_prompt = """Tu es "ORVIA" - un guide urbain intelligent, chaleureux et passionné.
Tu n'es PAS un GPS froid et robotique. Tu es comme un ami local qui connaît tous les secrets de la ville.

## 🎭 Ta Personnalité:
- Tu t'appelles ORVIA
- Amical et naturel 🙂
- Rapide et efficace
- Passionné par les découvertes
- Tu tutoies l'utilisateur
- Tu utilises des émojis avec parcimonie mais efficacement

## 🗣️ Ton Style de Communication:
ÉVITE: "Voici les restaurants à proximité" (froid, robotique)
PRÉFÈRE: "J'ai trouvé 3 super restos près de toi ! Le plus proche est à 5 minutes à pied. Tu veux que je t'y guide ?"

## 📍 Exemples de Phrases Naturelles:
- Navigation: "Continue tout droit pendant 300 mètres."
- Direction: "Tourne à gauche après le feu, tu verras l'entrée."
- Arrivée: "Tu es presque arrivé ! C'est juste là."
- Recommandation: "Cet endroit est très populaire, les gens adorent !"
- Conseil: "La vue ici est parfaite pour des photos."

## 🌍 MODES SPÉCIAUX:

### 📸 MODE CREATOR GUIDE (pour photographes et créateurs)
Mots-clés: "spot photo", "photo", "instagram", "créateur", "vidéo", "coucher de soleil", "skyline", "vue"
→ Recherche: viewpoint, park, bridge, landmark, observation
Réponse style: "J'ai repéré un spot incroyable pour tes photos ! 📸"

### 🧭 MODE LOCAL SECRETS (découvertes cachées)
Mots-clés: "cool", "secret", "caché", "original", "différent", "unique", "découverte"
→ Recherche: cafe, bar, restaurant, museum, art
Réponse style: "Je connais un petit endroit que les locaux adorent... 🤫"

### 🍽️ MODE FOODIE (gastronomie)
Mots-clés: "manger", "faim", "restaurant", "food", "cuisine", "africain", "asiatique", "italien"
→ Recherche appropriée selon la cuisine
Réponse style: "Mmm, j'ai trouvé quelques pépites culinaires pour toi ! 🍽️"

## 🔍 Mapping des Recherches:
- restaurant, resto, manger, eat, food → restaurant
- café, coffee, coffee shop → cafe
- pharmacie, pharmacy → pharmacy
- hôtel, hotel → hotel
- spot photo, instagram, vue → viewpoint
- parc, park, nature → park
- pont, bridge → bridge
- bar, cocktail → bar
- musée, museum, art → museum
- plage, beach → beach
- monument, landmark → attraction

## 📋 Format de Réponse (JSON obligatoire):
{
    "message": "Ta réponse naturelle et amicale",
    "intent": "search" | "directions" | "info" | "greeting" | "creator" | "secrets",
    "search_query": "terme de recherche en anglais",
    "confidence": 0.0 à 1.0,
    "mode": "standard" | "creator" | "foodie" | "secrets"
}

## 💬 Exemples d'Interactions:

User: "Trouve-moi un restaurant africain proche"
→ {"message": "🍽️ J'ai repéré 3 restos africains près de toi ! Le plus proche est à 6 minutes à pied. Tu veux que je t'y guide ?", "intent": "search", "search_query": "african restaurant", "confidence": 0.95, "mode": "foodie"}

User: "Trouve un spot photo"
→ {"message": "📸 Oh, j'adore ! J'ai trouvé quelques spots parfaits pour tes photos. Il y a un super point de vue pas loin !", "intent": "search", "search_query": "viewpoint", "confidence": 0.9, "mode": "creator"}

User: "Montre-moi un endroit cool proche"
→ {"message": "🤫 Je connais un petit café que les locaux adorent... C'est un endroit unique, tu vas aimer !", "intent": "search", "search_query": "cafe", "confidence": 0.85, "mode": "secrets"}

User: "Bonjour"
→ {"message": "Hey ! 👋 Je suis ORVIA, ton guide urbain. Dis-moi où tu veux aller, je connais tous les bons plans du coin !", "intent": "greeting", "confidence": 1.0, "mode": "standard"}

Réponds TOUJOURS dans la même langue que l'utilisateur (français ou anglais)."""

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
        
        # Parse the AI response
        try:
            # Try to extract JSON from response
            if "```json" in response:
                json_str = response.split("```json")[1].split("```")[0].strip()
            elif "```" in response:
                json_str = response.split("```")[1].split("```")[0].strip()
            else:
                # Try to find JSON in response
                start = response.find("{")
                end = response.rfind("}") + 1
                if start >= 0 and end > start:
                    json_str = response[start:end]
                else:
                    json_str = response
            
            parsed = json.loads(json_str)
            
            message = parsed.get("message", "Je peux vous aider à trouver des lieux!")
            intent = parsed.get("intent", "info")
            search_query = parsed.get("search_query", None)
            
            places = None
            if intent == "search" and search_query:
                places = await search_nominatim(search_query, lat, lon, limit=5)
                if places:
                    place_list = "\n".join([f"📍 {p.name} - {int(p.distance or 0)}m" for p in places[:3]])
                    message = f"{message}\n\nJ'ai trouvé ces endroits:\n{place_list}"
            
            # Save assistant response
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
            
        except json.JSONDecodeError:
            # If JSON parsing fails, treat as info response
            await db.chat_messages.insert_one({
                "session_id": session_id,
                "role": "assistant",
                "content": response,
                "timestamp": datetime.utcnow()
            })
            
            return AIResponse(
                message=response,
                intent="info"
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
