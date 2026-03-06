interface Env {
    WEATHER_API_KEY?: string;
}

// Open-Meteo API (free, no API key required)
export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        const url = new URL(context.request.url);
        const city = url.searchParams.get('city') || '부산';

        // Basic Geocoding Map for common Korean cities
        const cityMap: Record<string, { lat: number, lon: number, name: string }> = {
            '부산': { lat: 35.1796, lon: 129.0756, name: '부산' },
            '서울': { lat: 37.5665, lon: 126.9780, name: '서울' },
            '인천': { lat: 37.4563, lon: 126.7052, name: '인천' },
            '대구': { lat: 35.8714, lon: 128.6014, name: '대구' },
            '대전': { lat: 36.3504, lon: 127.3845, name: '대전' },
            '광주': { lat: 35.1595, lon: 126.8526, name: '광주' },
            '울산': { lat: 35.5384, lon: 129.3114, name: '울산' },
            '세종': { lat: 36.4800, lon: 127.2890, name: '세종' },
            '제주': { lat: 33.4996, lon: 126.5312, name: '제주' }
        };

        const location = cityMap[city] || cityMap['부산'];

        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}&current=temperature_2m,weather_code&timezone=Asia%2FSeoul&forecast_days=1`
        );

        if (!response.ok) {
            throw new Error('Weather API failed');
        }

        const data = await response.json() as any;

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
            location: location.name,
            fullText: `어이~ 지금 ${location.name} 날씨는 ${weatherDesc}이고 기온은 ${temp}도다. ${temp < 10 ? '추우니까 옷 단디 입고 다녀라!' : '날씨 괘안네!'}`
        }), {
            headers: { "Content-Type": "application/json" }
        });

    } catch (e: any) {
        return new Response(JSON.stringify({
            error: e.message,
            temperature: null,
            weather: null,
            location: '알 수 없음'
        }), {
            status: 200, // Return 200 to allow frontend to handle it gracefully
            headers: { "Content-Type": "application/json" }
        });
    }
};
