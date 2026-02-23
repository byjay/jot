import { test, expect } from '@playwright/test';

// NOTE: This is a skeleton e2e test. Adjust selectors and setup to match your app.
test('CalendarView renders and shows empty state by default', async ({ page }) => {
  // Start app (adjust URL/port as needed for your dev server)
  await page.goto('http://localhost:5173/');

  // Confirm the calendar header is visible
  await expect(page.locator('text=활동 달력')).toBeVisible();

  // Confirm the empty state message appears when no events are seeded
  await expect(page.locator('text=일정이 없습니다.')).toBeVisible();
});
