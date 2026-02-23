import React from 'react';
import { render, screen } from '@testing-library/react';
import CalendarView from '../components/CalendarView';
import { Transaction, Notice, Event } from '../types';

describe('CalendarView', () => {
  test('renders header and empty state with empty data', () => {
    const props = {
      transactions: [] as Transaction[],
      notices: [] as Notice[],
      events: [] as Event[],
      onClose: () => {},
      currentUser: '일반회원',
      onRefreshEvents: () => {},
    };

    render(<CalendarView {...props} />);

    // Verify the header renders
    expect(screen.getByText(/활동 달력/i)).toBeInTheDocument();

    // Verify empty state message shows when there are no items for the day
    expect(screen.getByText(/일정이 없습니다./)).toBeInTheDocument();
  });
});
