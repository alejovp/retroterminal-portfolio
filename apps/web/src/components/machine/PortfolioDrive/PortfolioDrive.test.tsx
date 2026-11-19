import { act, render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { Profiler } from 'react';
import { createDriveActivity } from '@/components/machine/Chassis/drive-activity';
import { PortfolioDrive } from './PortfolioDrive';

describe('PortfolioDrive', () => {
  test('names drive A by what it does', () => {
    const activity = createDriveActivity(60_000);
    const { rerender } = render(
      <PortfolioDrive
        activity={activity}
        diskInserted
        clickable
        onClick={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: 'Eject portfolio disk' })).toBeInTheDocument();

    rerender(
      <PortfolioDrive
        activity={activity}
        diskInserted={false}
        clickable
        onClick={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: 'Insert portfolio disk' })).toBeInTheDocument();
  });

  test('lights up while the drive activity is busy, committing once to light up and once to go dark', async () => {
    const activity = createDriveActivity(30);
    let driveCommits = 0;
    const { rerender } = render(
      <Profiler
        id="case"
        onRender={() => {
          driveCommits += 1;
        }}
      >
        <PortfolioDrive
          activity={activity}
          diskInserted
          clickable
          onClick={() => {}}
        />
      </Profiler>,
    );
    const commitsBeforeFlash = driveCommits;

    expect(screen.getByRole('button')).not.toHaveAttribute('data-busy');

    act(() => activity.flash());

    expect(screen.getByRole('button')).toHaveAttribute('data-busy');

    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.getByRole('button')).not.toHaveAttribute('data-busy');
    expect(driveCommits - commitsBeforeFlash).toBe(2);

    rerender(<div />);
  });
});
