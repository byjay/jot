-- notices 테이블에 모임 공지 팝업 설정 관련 필드 추가
ALTER TABLE notices ADD COLUMN expiredAt INTEGER;
ALTER TABLE notices ADD COLUMN settlementData TEXT;
ALTER TABLE notices ADD COLUMN receiptUrls TEXT;
ALTER TABLE notices ADD COLUMN targetAmount INTEGER;
ALTER TABLE notices ADD COLUMN memberCount INTEGER;
ALTER TABLE notices ADD COLUMN perMemberAmount INTEGER;