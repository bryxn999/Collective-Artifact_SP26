import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, useMap, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Search, MapPin, DollarSign, Store, Clock } from 'lucide-react';

// Component to dynamically update map center
function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 12);
  }, [center, map]);
  return null;
}

function App() {
  const [allGroceries, setAllGroceries] = useState([]);
  const [filteredGroceries, setFilteredGroceries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mapCenter, setMapCenter] = useState([35.2271, -80.8431]); // Default Charlotte
  
  // Search states
  const [locationQuery, setLocationQuery] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState(150);

  // Fetch groceries for a specific coordinate
  const fetchGroceries = async (lat, lng) => {
    setLoading(true);
    try {
      const query = `
        [out:json];
        (
          nwr["shop"="supermarket"](around:15000, ${lat}, ${lng});
          nwr["shop"="convenience"](around:15000, ${lat}, ${lng});
          nwr["shop"="department_store"]["name"~"Walmart",i](around:15000, ${lat}, ${lng});
          nwr["shop"="department_store"]["name"~"Sam's Club",i](around:15000, ${lat}, ${lng});
          nwr["shop"="wholesale"]["name"~"Sam's Club|Walmart",i](around:15000, ${lat}, ${lng});
        );
        out center;
      `;
      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: query
      });
      const data = await response.json();
      
      const points = data.elements
        .filter(element => (element.lat && element.lon) || (element.center && element.center.lat && element.center.lon))
        .map(element => {
          const pointLat = element.lat || element.center.lat;
          const pointLng = element.lon || element.center.lon;
          
          // Mock price between 20 and 150 for demonstration
          const mockPrice = 20 + Math.floor(Math.random() * 130);
          
          let color = '#22c55e'; // Green for cheap (< 60)
          if (mockPrice >= 100) {
            color = '#ef4444'; // Red for expensive (>= 100)
          } else if (mockPrice >= 60) {
            color = '#f97316'; // Orange for less expensive (60 - 99)
          }

          // Parse address components
          const addressParts = [
            element.tags?.['addr:housenumber'],
            element.tags?.['addr:street'],
            element.tags?.['addr:city']
          ].filter(Boolean);
          const address = addressParts.length > 0 ? addressParts.join(' ') : 'Address not listed';
          
          return {
            id: element.id,
            lat: pointLat,
            lng: pointLng,
            name: element.tags?.name || 'Unknown Store',
            price: mockPrice,
            color: color,
            address: address,
            hours: element.tags?.opening_hours || 'Hours not listed'
          };
        });
        
      setAllGroceries(points);
      setFilteredGroceries(points);
      setLoading(false);
    } catch (error) {
      console.error("Failed to fetch grocery data:", error);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroceries(mapCenter[0], mapCenter[1]);
  }, []); // Run once on mount for default location

  // Handle filtering by name and price
  useEffect(() => {
    const filtered = allGroceries.filter(store => {
      const matchesName = nameQuery === '' || store.name.toLowerCase().includes(nameQuery.toLowerCase());
      const matchesPrice = store.price <= maxPrice;
      return matchesName && matchesPrice;
    });
    setFilteredGroceries(filtered);
  }, [nameQuery, maxPrice, allGroceries]);

  // Handle location search (Geocoding)
  const handleLocationSearch = async (e) => {
    e.preventDefault();
    if (!locationQuery) return;
    
    setLoading(true);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationQuery)}`);
      const data = await response.json();
      if (data && data.length > 0) {
        const newLat = parseFloat(data[0].lat);
        const newLng = parseFloat(data[0].lon);
        setMapCenter([newLat, newLng]);
        // Re-fetch groceries for new location
        fetchGroceries(newLat, newLng);
      } else {
        alert("Location not found. Please try another address.");
        setLoading(false);
      }
    } catch (error) {
      console.error("Geocoding failed:", error);
      setLoading(false);
    }
  };

  return (
    <div style={{ height: '100vh', width: '100vw', position: 'relative', display: 'flex', flexDirection: 'column', backgroundColor: '#f3f4f6' }}>
      {/* Top Search & Filter Navigation Bar */}
      <div style={{
        backgroundColor: '#ffffff',
        padding: '20px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
        zIndex: 1000,
        display: 'flex',
        flexWrap: 'wrap',
        gap: '30px',
        alignItems: 'flex-end',
        justifyContent: 'center',
        borderBottom: '1px solid #e5e7eb'
      }}>
        {/* Location Search Form */}
        <form onSubmit={handleLocationSearch} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <MapPin size={16} /> Search Area / Address
          </label>
          <div style={{ display: 'flex', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', borderRadius: '8px' }}>
            <input 
              type="text" 
              placeholder="e.g., Charlotte, NC"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              style={{ padding: '10px 15px', borderRadius: '8px 0 0 8px', border: '1px solid #d1d5db', borderRight: 'none', outline: 'none', width: '220px', fontSize: '14px' }}
            />
            <button type="submit" style={{ padding: '10px 15px', borderRadius: '0 8px 8px 0', border: 'none', backgroundColor: '#2563eb', color: 'white', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '5px', transition: 'background-color 0.2s' }}>
              <Search size={16} /> Search
            </button>
          </div>
        </form>

        <div style={{ width: '1px', height: '50px', backgroundColor: '#e5e7eb', margin: '0 10px', display: window.innerWidth > 768 ? 'block' : 'none' }}></div>

        {/* Grocery Name Search */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Store size={16} /> Filter by Name
          </label>
          <input 
            type="text" 
            placeholder="e.g., Food Lion"
            value={nameQuery}
            onChange={(e) => setNameQuery(e.target.value)}
            style={{ padding: '10px 15px', borderRadius: '8px', border: '1px solid #d1d5db', outline: 'none', width: '220px', fontSize: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}
          />
        </div>

        {/* Price Maximum Slider */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '220px' }}>
          <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><DollarSign size={16} /> Max Price</span>
            <span style={{ color: '#2563eb', fontWeight: 'bold' }}>${maxPrice}</span>
          </label>
          <input 
            type="range" 
            min="20" 
            max="150" 
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            style={{ width: '100%', cursor: 'pointer', accentColor: '#2563eb' }}
          />
        </div>
      </div>

      {/* Map Container */}
      <div style={{ flex: 1, position: 'relative' }}>
        <MapContainer 
          center={mapCenter} 
          zoom={12} 
          style={{ height: '100%', width: '100%', zIndex: 1 }}
        >
          <MapUpdater center={mapCenter} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          {/* Individual Store Markers */}
          {filteredGroceries.map(store => (
            <CircleMarker
              key={store.id}
              center={[store.lat, store.lng]}
              pathOptions={{ 
                color: store.color,
                fillColor: store.color,
                fillOpacity: 0.7,
                weight: 2
              }}
              radius={8}
            >
              <Popup>
                <div style={{ padding: '2px', minWidth: '180px' }}>
                  <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', borderBottom: '1px solid #eee', paddingBottom: '6px' }}>{store.name}</h3>
                  
                  <div style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#4b5563', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                      <MapPin size={14} style={{ marginTop: '2px', flexShrink: 0, color: '#6b7280' }} />
                      <span style={{ lineHeight: '1.3' }}>{store.address}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                      <Clock size={14} style={{ marginTop: '1px', flexShrink: 0, color: '#6b7280' }} />
                      <span style={{ lineHeight: '1.3' }}>{store.hours}</span>
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#f8fafc', padding: '8px', borderRadius: '6px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '2px' }}>Average Cart Total</span>
                    <strong style={{ color: store.color, fontSize: '18px' }}>${store.price}</strong>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>

        {/* Legend Overlay at Bottom */}
        <div style={{
          position: 'absolute',
          bottom: '30px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          padding: '12px 24px',
          borderRadius: '12px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          zIndex: 1000,
          fontWeight: 'bold',
          color: '#333',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px'
        }}>
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
               <span style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid #2563eb', borderTopColor: 'transparent', animation: 'spin 1s linear infinite' }}></span>
               Fetching live data...
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', fontSize: '13px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#22c55e', border: '2px solid #22c55e' }}></div>
                <span>Affordable (&lt;$60)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#f97316', border: '2px solid #f97316' }}></div>
                <span>Average ($60-$99)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#ef4444', border: '2px solid #ef4444' }}></div>
                <span>Expensive ($100+)</span>
              </div>
            </div>
          )}
        </div>
      </div>
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes spin { 100% { transform: rotate(360deg); } }
        .leaflet-popup-content-wrapper { border-radius: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.15); }
        .leaflet-popup-content { margin: 12px; }
      `}} />
    </div>
  );
}

export default App;
