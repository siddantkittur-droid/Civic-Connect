import React from 'react';
import { HeroSection } from './HeroSection';
import { ImpactStats } from './ImpactStats';
import { GovResearchSection } from './GovResearchSection';
import { CivicIssuesCards } from './CivicIssuesCards';
import { HowItWorks } from './HowItWorks';
import { CollaborationSection } from './CollaborationSection';
import { CTASection } from './CTASection';

export const LandingPage: React.FC = () => {
  return (
    <div className="w-full">
      <HeroSection />
      <ImpactStats />
      <GovResearchSection />
      <CivicIssuesCards />
      <HowItWorks />
      <CollaborationSection />
      <CTASection />
    </div>
  );
};
