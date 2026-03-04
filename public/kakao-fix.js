// KakaoTalk In-App Browser Fix
var userAgent = navigator.userAgent.toLowerCase();
var isKakaoTalk = /kakaotalk/i.test(userAgent);
var isInAppBrowser = /instagram|fban|fbav/i.test(userAgent);

if (isKakaoTalk) {
  // KakaoTalk specific redirect
  var currentUrl = encodeURIComponent(window.location.href);
  window.location.href = 'kakaotalk://web/openExternal?url=' + currentUrl;
} else if (isInAppBrowser) {
  // Other in-app browsers
  alert('외부 브라우저에서 열어주세요!');
}
