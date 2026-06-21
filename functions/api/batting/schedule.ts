// GET /api/batting/schedule - 월드컵 경기 일정 자동 크롤링
export const onRequestGet = async (context: any) => {
  try {
    // 2026 FIFA 월드컵 한국 경기 일정 조회
    // API: RapidAPI의 api-football (또는 ESPN API)

    // 방법 1: api-football (RapidAPI)
    const { env } = context;
    const apiKey = env?.API_FOOTBALL_KEY || '';

    if (!apiKey) {
      // 데모: 고정 일정 반환
      return new Response(JSON.stringify({
        matches: [
          {
            id: 2,
            title: '⚽ 2026 FIFA 월드컵 | A조 조별리그 최종전',
            team1: '🇰🇷 대한민국',
            team2: '🇿🇦 남아공',
            startTime: '2026-06-25 10:00',
            location: '몬테레이 스타디움, 멕시코',
            description: 'A조 조별리그 최종전 - 조 1·2위 경쟁을 결정하는 경기',
            status: 'upcoming',
            hasOvertime: false,
          },
          {
            id: 3,
            title: '⚽ 2026 FIFA 월드컵 | 16강',
            team1: '🇰🇷 대한민국',
            team2: 'TBD (미정)',
            startTime: 'TBD',
            location: 'TBD',
            description: '16강 진출 후 상대팀 결정',
            status: 'pending',
            hasOvertime: true,
          }
        ],
        source: 'demo',
        lastUpdated: new Date().toISOString(),
        note: '실제 API 키 설정 필요'
      }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 방법 2: 실제 API 호출 (API 키 설정시)
    try {
      const response = await fetch('https://api-football-v1.p.rapidapi.com/v3/fixtures?team=1915&season=2026&league=1', {
        method: 'GET',
        headers: {
          'x-rapidapi-key': apiKey,
          'x-rapidapi-host': 'api-football-v1.p.rapidapi.com'
        }
      });

      if (response.ok) {
        const data = await response.json();
        const matches = parseMatches(data);
        return new Response(JSON.stringify({
          matches,
          source: 'api-football',
          lastUpdated: new Date().toISOString()
        }), {
          headers: { 'Content-Type': 'application/json' }
        });
      }
    } catch (e) {
      console.error('API 호출 실패:', e);
    }

    // 폴백: 공식 사이트 크롤링 시도
    const crawledMatches = await crawlFifaWebsite();
    return new Response(JSON.stringify({
      matches: crawledMatches,
      source: 'crawled',
      lastUpdated: new Date().toISOString()
    }), {
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (e: any) {
    console.error('스케줄 조회 오류:', e);
    return new Response(JSON.stringify({
      error: e.message || '스케줄 조회 실패',
      matches: []
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};

// API 응답 파싱
function parseMatches(data: any) {
  const matches: any[] = [];
  const fixtures = data.response || [];

  fixtures.forEach((fixture: any) => {
    const teams = fixture.teams;
    const league = fixture.league;

    // 한국 경기만 필터링
    if (teams.home.name === 'South Korea' || teams.away.name === 'South Korea') {
      const homeTeam = teams.home.name === 'South Korea' ? '🇰🇷 대한민국' : `🚩 ${teams.home.name}`;
      const awayTeam = teams.away.name === 'South Korea' ? '🇰🇷 대한민국' : `🚩 ${teams.away.name}`;

      matches.push({
        id: fixture.fixture.id,
        title: `⚽ 2026 FIFA 월드컵 | ${league.name}`,
        team1: fixture.teams.home.name === 'South Korea' ? homeTeam : awayTeam,
        team2: fixture.teams.home.name === 'South Korea' ? awayTeam : homeTeam,
        startTime: new Date(fixture.fixture.date).toLocaleString('ko-KR'),
        location: fixture.fixture.venue?.name || 'TBD',
        description: `${fixture.league.name} - ${fixture.league.round || ''}`,
        status: fixture.fixture.status.short === 'NS' ? 'upcoming' : 'finished',
        score: fixture.goals ? {
          team1: fixture.goals.home,
          team2: fixture.goals.away
        } : undefined,
        hasOvertime: league.name.includes('Round of 16') ||
                    league.name.includes('Quarterfinal') ||
                    league.name.includes('Semifinal') ||
                    league.name.includes('Final'),
      });
    }
  });

  return matches;
}

// 공식 사이트 크롤링 (폴백)
async function crawlFifaWebsite() {
  try {
    // FIFA 공식 웹사이트에서 한국 경기 일정 크롤링
    const response = await fetch('https://www.fifa.com/fifaplus/en/tournaments/mens/worldcup/2026');
    const html = await response.text();

    // JSON-LD 데이터 추출
    const jsonMatch = html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
    if (jsonMatch) {
      const jsonData = JSON.parse(jsonMatch[1]);
      return parseJsonLdMatches(jsonData);
    }
  } catch (e) {
    console.error('FIFA 크롤링 실패:', e);
  }

  // 최종 폴백: 고정 데이터
  return [
    {
      id: 2,
      title: '⚽ 2026 FIFA 월드컵 | A조 조별리그 최종전',
      team1: '🇰🇷 대한민국',
      team2: '🇿🇦 남아공',
      startTime: '2026-06-25 10:00',
      location: '몬테레이 스타디움, 멕시코',
      description: 'A조 조별리그 최종전',
      status: 'upcoming',
      hasOvertime: false,
    }
  ];
}

function parseJsonLdMatches(jsonData: any) {
  // JSON-LD 구조에서 경기 정보 추출
  // 구조는 웹사이트마다 다르므로 조정 필요
  const matches: any[] = [];

  if (jsonData.event) {
    const events = Array.isArray(jsonData.event) ? jsonData.event : [jsonData.event];

    events.forEach((event: any) => {
      if (event.name?.includes('Korea') || event.name?.includes('대한민국')) {
        matches.push({
          id: event.identifier?.split('/').pop() || Date.now(),
          title: `⚽ ${event.name}`,
          team1: event.competitor?.[0]?.name || 'Team 1',
          team2: event.competitor?.[1]?.name || 'Team 2',
          startTime: event.startDate || 'TBD',
          location: event.location?.name || 'TBD',
          description: event.description || 'World Cup Match',
          status: event.eventStatus === 'EventScheduled' ? 'upcoming' : 'finished',
          hasOvertime: event.name?.includes('Round of 16') ||
                      event.name?.includes('Finals'),
        });
      }
    });
  }

  return matches;
}
