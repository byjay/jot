import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, type Env } from './_utils';
import { resolveLoginMemberName } from '../../services/memberAccess';
import { sendKakaoFeedNotification } from './kakaoNotifyHelpers';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  if (!(await verifyAdmin(request, env))) {
    return unauthorizedResponse();
  }

  if (!env.KAKAO_REST_API_KEY) {
    return errorResponse('KAKAO_REST_API_KEY가 설정되지 않았습니다.', 500);
  }

  try {
    const { message, excludeMember, link } = await request.json() as any;
    const excludedName = excludeMember ? resolveLoginMemberName(excludeMember) : null;

    if (!message) {
      return errorResponse('메시지 내용이 필요합니다.', 400);
    }

    const { success, failed } = await sendKakaoFeedNotification(env, {
      title: '새 공지 알림이 도착했습니다',
      description: String(message),
      buttonTitle: '장부 확인하기',
      itemCategory: '관리자알림',
      detailItems: [
        { item: '발송구분', item_op: '관리자 수동 발송' },
      ],
      webUrl: link?.web_url || link?.mobile_web_url || 'https://jot.blogreet.com',
      mobileWebUrl: link?.mobile_web_url || link?.web_url || 'https://jot.blogreet.com',
    }, {
      excludeMember: excludedName,
    });

    return successResponse({ success, failed });
  } catch (error: any) {
    return errorResponse(error.message || 'Failed to send Kakao notifications');
  }
};
