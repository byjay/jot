import type { Env } from './_utils';

const APP_URL = 'https://jot.blogreet.com';
const APP_ICON_URL = 'https://jot.blogreet.com/ledger_app_icon.png';

type NotifyResult = {
  success: string[];
  failed: string[];
};

type FeedItem = {
  item: string;
  item_op: string;
};

type NotificationPayload = {
  title: string;
  description: string;
  buttonTitle?: string;
  itemCategory: string;
  detailItems?: FeedItem[];
  webUrl?: string;
  mobileWebUrl?: string;
};

export async function ensureKakaoTokensTable(env: Env) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS kakao_tokens (
      member_name TEXT PRIMARY KEY,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      refresh_expires_at INTEGER NOT NULL,
      kakao_id INTEGER DEFAULT 0,
      nickname TEXT DEFAULT '',
      account_name TEXT DEFAULT '',
      name_verified INTEGER DEFAULT 0,
      agreed_at INTEGER DEFAULT 0,
      updated_at INTEGER NOT NULL
    )
  `).run();

  await env.DB.prepare(`ALTER TABLE kakao_tokens ADD COLUMN account_name TEXT DEFAULT ''`).run().catch(() => undefined);
  await env.DB.prepare(`ALTER TABLE kakao_tokens ADD COLUMN name_verified INTEGER DEFAULT 0`).run().catch(() => undefined);
  await env.DB.prepare(`ALTER TABLE kakao_tokens ADD COLUMN agreed_at INTEGER DEFAULT 0`).run().catch(() => undefined);
}

function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, Math.max(0, maxLength - 1))}…`;
}

function buildFeedTemplate(payload: NotificationPayload) {
  const webUrl = payload.webUrl || APP_URL;
  const mobileWebUrl = payload.mobileWebUrl || APP_URL;
  const items = (payload.detailItems || []).slice(0, 5);

  return {
    object_type: 'feed',
    content: {
      title: truncate(payload.title, 100),
      description: truncate(payload.description, 200),
      image_url: APP_ICON_URL,
      image_width: 640,
      image_height: 640,
      link: {
        web_url: webUrl,
        mobile_web_url: mobileWebUrl,
      },
    },
    item_content: {
      profile_text: '사이좋계 알림',
      profile_image_url: APP_ICON_URL,
      title_image_url: APP_ICON_URL,
      title_image_text: 'JOT',
      title_image_category: payload.itemCategory,
      items,
    },
    button_title: payload.buttonTitle || '장부에서 확인하기',
    buttons: [
      {
        title: payload.buttonTitle || '장부에서 확인하기',
        link: {
          web_url: webUrl,
          mobile_web_url: mobileWebUrl,
        },
      },
    ],
  };
}

async function refreshAccessToken(env: Env, row: any) {
  if (!env.KAKAO_REST_API_KEY) {
    return { ok: false as const, reason: 'KAKAO_REST_API_KEY가 설정되지 않았습니다.' };
  }

  const refreshResponse = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: env.KAKAO_REST_API_KEY,
      refresh_token: row.refresh_token,
    }),
  });

  if (!refreshResponse.ok) {
    return { ok: false as const, reason: '토큰 갱신 실패' };
  }

  const refreshData = await refreshResponse.json() as any;
  const accessToken = String(refreshData.access_token || '');

  await env.DB.prepare(
    'UPDATE kakao_tokens SET access_token = ?, refresh_token = ?, expires_at = ?, refresh_expires_at = ?, updated_at = ? WHERE member_name = ?'
  ).bind(
    accessToken,
    refreshData.refresh_token || row.refresh_token,
    Date.now() + (Number(refreshData.expires_in || 0) * 1000),
    refreshData.refresh_token_expires_in
      ? Date.now() + (Number(refreshData.refresh_token_expires_in) * 1000)
      : row.refresh_expires_at,
    Date.now(),
    row.member_name
  ).run();

  return { ok: true as const, accessToken };
}

export async function sendKakaoFeedNotification(
  env: Env,
  payload: NotificationPayload,
  options?: { excludeMember?: string | null }
): Promise<NotifyResult> {
  await ensureKakaoTokensTable(env);

  const tokenRows = await env.DB.prepare(
    'SELECT * FROM kakao_tokens WHERE name_verified = 1 AND (expires_at > ? OR refresh_expires_at > ?) ORDER BY member_name ASC'
  ).bind(Date.now(), Date.now()).all() as any;

  const success: string[] = [];
  const failed: string[] = [];
  const templateObject = buildFeedTemplate(payload);

  for (const row of tokenRows.results || []) {
    if (options?.excludeMember && row.member_name === options.excludeMember) {
      continue;
    }

    let accessToken = row.access_token;

    if (Date.now() >= Number(row.expires_at || 0)) {
      if (Date.now() >= Number(row.refresh_expires_at || 0)) {
        failed.push(`${row.member_name} (재로그인 필요)`);
        continue;
      }

      const refreshed = await refreshAccessToken(env, row);
      if (!refreshed.ok) {
        failed.push(`${row.member_name} (${refreshed.reason})`);
        continue;
      }

      accessToken = refreshed.accessToken;
    }

    const sendResponse = await fetch('https://kapi.kakao.com/v2/api/talk/memo/default/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
      },
      body: new URLSearchParams({
        template_object: JSON.stringify(templateObject),
      }),
    });

    if (sendResponse.ok) {
      success.push(row.member_name);
      continue;
    }

    const details = await sendResponse.text();
    failed.push(`${row.member_name} (${sendResponse.status}: ${details.slice(0, 80)})`);
  }

  return { success, failed };
}

export async function sendNoticeCreatedNotification(
  env: Env,
  notice: {
    user: string;
    content: string;
    date: string;
    type?: string;
    meetingDate?: string | null;
    meetingTime?: string | null;
    meetingLocation?: string | null;
  }
) {
  const isMeetingNotice = notice.type === 'meeting';
  const detailItems: FeedItem[] = [
    { item: '등록자', item_op: truncate(notice.user || '관리자', 20) },
    { item: '등록일', item_op: truncate(notice.date || '-', 20) },
  ];

  if (notice.meetingDate) {
    detailItems.push({ item: '모임일', item_op: truncate(notice.meetingDate, 20) });
  }
  if (notice.meetingTime) {
    detailItems.push({ item: '시간', item_op: truncate(notice.meetingTime, 20) });
  }
  if (notice.meetingLocation) {
    detailItems.push({ item: '장소', item_op: truncate(notice.meetingLocation, 20) });
  }

  return sendKakaoFeedNotification(env, {
    title: isMeetingNotice ? '새 모임 공지가 등록되었습니다' : '새 공지사항이 등록되었습니다',
    description: notice.content,
    buttonTitle: isMeetingNotice ? '모임 공지 보기' : '공지사항 보기',
    itemCategory: isMeetingNotice ? '모임공지' : '공지사항',
    detailItems,
    webUrl: `${APP_URL}/`,
    mobileWebUrl: `${APP_URL}/`,
  });
}

export async function sendEventCreatedNotification(
  env: Env,
  event: {
    user: string;
    date: string;
    title: string;
  }
) {
  return sendKakaoFeedNotification(env, {
    title: '새 일정이 등록되었습니다',
    description: event.title,
    buttonTitle: '일정 보기',
    itemCategory: '일정',
    detailItems: [
      { item: '제목', item_op: truncate(event.title, 20) },
      { item: '일정일', item_op: truncate(event.date, 20) },
      { item: '등록자', item_op: truncate(event.user || '관리자', 20) },
    ],
    webUrl: `${APP_URL}/`,
    mobileWebUrl: `${APP_URL}/`,
  });
}
