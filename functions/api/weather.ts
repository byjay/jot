interface Env {
    WEATHER_API_KEY?: string;
}

// Open-Meteo API (free, no API key required)
export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        // Busan coordinates (where the group usually meets)
        const lat = 35.1796;
        const lon = 129.0756;
        
        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Asia%2FSeoul&forecast_days=1`
        );
        
        if (!response.ok) {
            throw new Error('Weather API failed');
        }
        
        const data = await response.json();
        
        // Weather code to Korean description
        const weatherCode = data.current.weather_code;
        const temp = data.current.temperature_2m;
        
        const weatherMap: Record<number, string> = {
            0: '맑음',
            1: '대체로 맑음',
            2: '구름 조금',
            3: '흐림',
            45: '안개',
            48: '안개',
            51: '이슬비',
            53: '이슬비',
            55: '이슬비',
            61: '비',
            63: '비',
            65: '비',
            71: '눈',
            73: '눈',
            75: '눈',
            80: '소나기',
            81: '소나기',
            82: '소나기',
            95: '천둥번개',
            96: '천둥번개',
            99: '천둥번개'
        };
        
        const weatherDesc = weatherMap[weatherCode] || '흐림';
        
        return new Response(JSON.stringify({
            temperature: temp,
            weather: weatherDesc,
            location: '부산',
            fullText: `오늘 부산 날씨는 ${weatherDesc}, 기온 ${temp}°C`
        }), {
            headers: { "Content-Type": "application/json" }
        });
        
    } catch (e: any) {
        return new Response(JSON.stringify({ 
            error: e.message,
            temperature: null,
            weather: null
        }), { 
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }
};
