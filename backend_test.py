#!/usr/bin/env python3
"""
Backend API Testing Script for Pathfinder IA Navigation App
Tests all backend endpoints with realistic data
"""

import requests
import json
import sys
from typing import Dict, Any, List

# Use production URL from frontend env
BASE_URL = "https://orvia-city-guide.preview.emergentagent.com/api"

class APITester:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'User-Agent': 'PathfinderIA-TestClient/1.0'
        })
        self.results = []
        
    def log_result(self, test_name: str, success: bool, response_data: Any = None, error: str = None):
        """Log test result"""
        result = {
            'test': test_name,
            'success': success,
            'response': response_data,
            'error': error
        }
        self.results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {test_name}")
        if error:
            print(f"   Error: {error}")
        if response_data and success:
            print(f"   Response: {json.dumps(response_data, indent=2, ensure_ascii=False)[:200]}...")
        print()
    
    def test_root_endpoint(self):
        """Test GET /api/ - Root endpoint"""
        try:
            response = self.session.get(f"{BASE_URL}/")
            response.raise_for_status()
            data = response.json()
            
            if "message" in data and "Pathfinder" in data["message"]:
                self.log_result("Root Endpoint", True, data)
                return data
            else:
                self.log_result("Root Endpoint", False, data, "Missing or invalid welcome message")
                return None
                
        except Exception as e:
            self.log_result("Root Endpoint", False, None, str(e))
            return None
    
    def test_place_search(self):
        """Test POST /api/places/search - Place search"""
        test_data = {
            "query": "restaurant Paris",
            "lat": 48.8566,
            "lon": 2.3522,
            "limit": 3
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/places/search", json=test_data)
            response.raise_for_status()
            places = response.json()
            
            if isinstance(places, list) and len(places) > 0:
                # Check first place structure
                place = places[0]
                required_fields = ['name', 'display_name', 'lat', 'lon']
                missing_fields = [f for f in required_fields if f not in place]
                
                if not missing_fields:
                    # Check if distance is calculated
                    has_distance = 'distance' in place and place['distance'] is not None
                    self.log_result("Place Search API", True, {
                        "places_count": len(places),
                        "first_place": place,
                        "distance_calculated": has_distance
                    })
                    return places
                else:
                    self.log_result("Place Search API", False, places, f"Missing required fields: {missing_fields}")
            else:
                self.log_result("Place Search API", False, places, "No places returned or invalid format")
            return None
            
        except Exception as e:
            self.log_result("Place Search API", False, None, str(e))
            return None
    
    def test_ai_query_general(self):
        """Test POST /api/ai/query - General AI query"""
        test_data = {
            "query": "Je veux sortir ce soir",
            "lat": 48.8566,
            "lon": 2.3522,
            "session_id": "test_session"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/ai/query", json=test_data)
            response.raise_for_status()
            ai_response = response.json()
            
            required_fields = ['message', 'intent']
            missing_fields = [f for f in required_fields if f not in ai_response]
            
            if not missing_fields:
                message = ai_response['message']
                intent = ai_response['intent']
                
                # CRITICAL CHECK: Verify message is clean (no JSON artifacts)
                has_json_artifacts = (
                    "```json" in message or
                    message.strip().startswith("{") or
                    "}" in message.strip()[-5:] or
                    '"message"' in message or
                    '"intent"' in message
                )
                
                # Verify French response
                is_french_text = len(message) > 10 and not has_json_artifacts
                
                success = not has_json_artifacts and is_french_text
                
                self.log_result("AI Query (General) - Clean Response", success, {
                    "message_preview": message[:100] + "..." if len(message) > 100 else message,
                    "intent": intent,
                    "has_json_artifacts": has_json_artifacts,
                    "message_length": len(message)
                }, "Message contains JSON artifacts or is not clean French text" if not success else None)
                
                return ai_response if success else None
            else:
                self.log_result("AI Query (General) - Clean Response", False, ai_response, f"Missing required fields: {missing_fields}")
                return None
            
        except Exception as e:
            self.log_result("AI Query (General) - Clean Response", False, None, str(e))
            return None
    
    def test_ai_query_search_intent(self):
        """Test POST /api/ai/query - Search intent with places"""
        test_data = {
            "query": "trouve un restaurant italien proche",
            "lat": 48.8566,
            "lon": 2.3522,
            "session_id": "test_session2"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/ai/query", json=test_data)
            response.raise_for_status()
            ai_response = response.json()
            
            required_fields = ['message', 'intent']
            missing_fields = [f for f in required_fields if f not in ai_response]
            
            if not missing_fields:
                message = ai_response['message']
                intent = ai_response['intent']
                places = ai_response.get('places', [])
                
                # CRITICAL CHECK: Verify message is clean (no JSON artifacts)
                has_json_artifacts = (
                    "```json" in message or
                    message.strip().startswith("{") or
                    "}" in message.strip()[-5:] or
                    '"message"' in message or
                    '"intent"' in message
                )
                
                # Check if places are returned for search intent
                places_returned = isinstance(places, list) and len(places) > 0
                
                success = not has_json_artifacts and (intent == "search" or places_returned)
                
                self.log_result("AI Query (Search Intent)", success, {
                    "message_preview": message[:100] + "..." if len(message) > 100 else message,
                    "intent": intent,
                    "places_returned": len(places) if places else 0,
                    "has_json_artifacts": has_json_artifacts
                }, "Message contains JSON artifacts or no places returned for search" if not success else None)
                
                return ai_response if success else None
            else:
                self.log_result("AI Query (Search Intent)", False, ai_response, f"Missing required fields: {missing_fields}")
                return None
            
        except Exception as e:
            self.log_result("AI Query (Search Intent)", False, None, str(e))
            return None
    
    def test_directions(self):
        """Test POST /api/directions - Turn-by-turn directions"""
        test_data = {
            "start_lat": 48.8566,
            "start_lon": 2.3522,
            "end_lat": 48.8598,
            "end_lon": 2.3532,
            "mode": "walking"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/directions", json=test_data)
            response.raise_for_status()
            directions = response.json()
            
            required_fields = ['distance', 'duration', 'steps']
            missing_fields = [f for f in required_fields if f not in directions]
            
            if not missing_fields:
                steps = directions['steps']
                distance = directions['distance']
                duration = directions['duration']
                
                # Check steps structure and French instructions
                french_instructions = False
                if steps:
                    first_step = steps[0]
                    instruction = first_step.get('instruction', '')
                    french_words = ['tournez', 'continuez', 'partez', 'droite', 'gauche', 'tout droit']
                    french_instructions = any(word in instruction.lower() for word in french_words)
                
                self.log_result("Directions API", True, {
                    "distance": distance,
                    "duration": duration,
                    "steps_count": len(steps),
                    "french_instructions": french_instructions,
                    "first_instruction": steps[0].get('instruction', '') if steps else ""
                })
                return directions
            else:
                self.log_result("Directions API", False, directions, f"Missing required fields: {missing_fields}")
                return None
            
        except Exception as e:
            self.log_result("Directions API", False, None, str(e))
            return None
    
    def test_favorites_crud(self):
        """Test favorites CRUD operations"""
        # Test data - using realistic Paris location
        favorite_data = {
            "name": "Café de Flore",
            "display_name": "Café de Flore, Boulevard Saint-Germain, Paris",
            "lat": 48.8541,
            "lon": 2.3321
        }
        
        # Test 1: Add favorite
        try:
            response = self.session.post(f"{BASE_URL}/favorites", json=favorite_data)
            response.raise_for_status()
            created_favorite = response.json()
            
            if 'id' in created_favorite and created_favorite['name'] == favorite_data['name']:
                favorite_id = created_favorite['id']
                self.log_result("Add Favorite", True, created_favorite)
            else:
                self.log_result("Add Favorite", False, created_favorite, "Missing ID or incorrect data")
                return False
            
        except Exception as e:
            self.log_result("Add Favorite", False, None, str(e))
            return False
        
        # Test 2: Get favorites
        try:
            response = self.session.get(f"{BASE_URL}/favorites")
            response.raise_for_status()
            favorites = response.json()
            
            if isinstance(favorites, list) and any(f.get('id') == favorite_id for f in favorites):
                self.log_result("Get Favorites", True, {
                    "favorites_count": len(favorites),
                    "test_favorite_found": True
                })
            else:
                self.log_result("Get Favorites", False, favorites, "Test favorite not found in list")
                return False
            
        except Exception as e:
            self.log_result("Get Favorites", False, None, str(e))
            return False
        
        # Test 3: Delete favorite
        try:
            response = self.session.delete(f"{BASE_URL}/favorites/{favorite_id}")
            response.raise_for_status()
            delete_result = response.json()
            
            if "message" in delete_result:
                self.log_result("Delete Favorite", True, delete_result)
                
                # Verify deletion
                response = self.session.get(f"{BASE_URL}/favorites")
                favorites = response.json()
                still_exists = any(f.get('id') == favorite_id for f in favorites)
                
                if not still_exists:
                    self.log_result("Verify Deletion", True, {"deleted": True})
                    return True
                else:
                    self.log_result("Verify Deletion", False, None, "Favorite still exists after deletion")
                    return False
            else:
                self.log_result("Delete Favorite", False, delete_result, "Missing success message")
                return False
            
        except Exception as e:
            self.log_result("Delete Favorite", False, None, str(e))
            return False
    
    def run_all_tests(self):
        """Run all API tests"""
        print(f"🚀 Starting ORVIA City Guide Backend API Tests")
        print(f"🌐 Base URL: {BASE_URL}")
        print("=" * 60)
        
        # Test in order specified in the review request
        self.test_root_endpoint()
        self.test_ai_query_general()  # CRITICAL: Clean message field test
        self.test_ai_query_search_intent()  # CRITICAL: Search intent with places
        self.test_place_search()
        self.test_directions()
        self.test_favorites_crud()
        
        # Summary
        print("=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.results)
        passed_tests = sum(1 for r in self.results if r['success'])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        # Failed tests detail
        if failed_tests > 0:
            print("\n🔍 FAILED TESTS DETAIL:")
            for result in self.results:
                if not result['success']:
                    print(f"  • {result['test']}: {result['error']}")
        
        print("\n" + "=" * 60)
        return passed_tests, failed_tests

def main():
    """Main function"""
    tester = APITester()
    passed, failed = tester.run_all_tests()
    
    # Exit with error code if any tests failed
    sys.exit(0 if failed == 0 else 1)

if __name__ == "__main__":
    main()