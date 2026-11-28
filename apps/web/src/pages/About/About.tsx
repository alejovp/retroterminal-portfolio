import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { aboutQuery } from '@/services/queries';
import { useArchiveStatus } from '@/services/use-archive-status';
import { ArchiveStatus } from '@/components/shared/ArchiveStatus/ArchiveStatus';
import { Panel } from '@/components/shared/Panel/Panel';
import { StatusMessage } from '@/components/shared/StatusMessage/StatusMessage';
import { dosCommandGuide } from '@/services/dos-shell';
import './about-page.css';

export const About: React.FC = () => {
  const query = useQuery(aboutQuery);
  const data = query.data ?? null;
  const status = useArchiveStatus(query, query.data === null);

  if (status === 'waking' || status === 'offline') {
    return (
      <ArchiveStatus
        status={status}
        onRetry={() => query.refetch()}
      />
    );
  }

  if (query.isPending) {
    return <div className="h-64" />;
  }

  if (!data) {
    return <StatusMessage>NO_RECORDS_FOUND.</StatusMessage>;
  }

  return (
    <Panel
      title="> README"
      className="max-w-3xl mx-auto z-10"
    >
      <div className="font-prime space-y-4 md:space-y-6 text-sm md:text-lg leading-relaxed">
        {data.bio.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}

        <div className="about-box">
          <h3 className="font-bold mb-2 text-lg md:text-xl font-terminal">DOS_COMMANDS:</h3>
          <dl className="about-command-list text-xs md:text-sm">
            {dosCommandGuide.map((entry) => (
              <React.Fragment key={entry.command}>
                <dt className="flex items-center">
                  <span className="mr-2 text-[#ffb000]">{'>'}</span>
                  {entry.command}
                </dt>
                <dd>{entry.description}</dd>
              </React.Fragment>
            ))}
          </dl>
        </div>
      </div>
    </Panel>
  );
};
